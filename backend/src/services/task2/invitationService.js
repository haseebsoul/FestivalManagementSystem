import crypto from "node:crypto";
import mongoose from "mongoose";

import Event from "../../models/Event.js";
import Festival from "../../models/Festival.js";
import Invitation from "../../models/Invitation.js";
import Registration from "../../models/Registration.js";
import Entry from "../../models/Entry.js";
import Team from "../../models/Team.js";
import User from "../../models/User.js";
import { env } from "../../config/env.js";
import {
  withTransaction,
  touchEventWrites,
  touchParticipantWrites,
  isDuplicateKeyError
} from "./transactionService.js";
import { createTask2Notice } from "./notificationService.js";
import { sendCompetitionInvitationEmail, sendInvitationRevokedEmail } from "./emailService.js";

function httpError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function normalizeEmail(value) {
  const email = String(value || "").trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw httpError("Enter a valid registered participant email address.", 422);
  }
  return email;
}

async function festivalClock(session) {
  const festival = await Festival.findOne({ profileId: "P27" }).session(session).lean();
  if (!festival) throw httpError("Festival has not been configured.", 503);
  return festival.festivalClockAt;
}

function assertOpenCompetition(event, clock) {
  if (!event || event.format !== "Competition" || event.publicationStatus !== "Published") {
    throw httpError("Published Competition not found.", 404);
  }
  if (clock < event.openingAt || clock >= event.closingAt) {
    throw httpError("Invitation actions are allowed only while Competition registration is open.", 409);
  }
}

function safeInvitation(invitation) {
  const value = invitation.toObject ? invitation.toObject() : { ...invitation };
  delete value.tokenHash;
  return value;
}

async function expireOtherPendingInvitations({ event, recipientId, clock, excludeId, session }) {
  const filter = { eventId: event._id, recipientId, status: "pending" };
  if (excludeId) filter._id = { $ne: excludeId };
  const pending = await Invitation.find(filter).session(session);

  for (const item of pending) {
    item.status = "expired";
    item.expiredAt = clock;
    item.outcomeActorId = recipientId;
    await item.save({ session });
    const changeId = "invite-expired:" + String(item._id);
    await createTask2Notice({
      recipientId: item.recipientId,
      eventId: event._id,
      eventCode: event.code,
      teamId: item.teamId,
      changeId,
      action: "invitation-expired",
      title: "Competition invitation expired",
      message: "An outstanding invitation expired because you joined another team for " + event.code + ".",
      session
    });
    await createTask2Notice({
      recipientId: item.senderId,
      eventId: event._id,
      eventCode: event.code,
      teamId: item.teamId,
      changeId,
      action: "invitation-expired",
      title: "Team invitation expired",
      message: "An invitation to " + item.recipientEmail + " expired after they joined another team for " + event.code + ".",
      session
    });
  }
}

export async function createInvitation(senderId, teamId, emailValue) {
  if (!mongoose.isValidObjectId(teamId)) throw httpError("Invalid team identifier.", 400);
  const recipientEmail = normalizeEmail(emailValue);
  const rawToken = crypto.randomBytes(32).toString("base64url");
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");

  let committed;
  try {
    committed = await withTransaction(async (session) => {
      const team = await Team.findById(teamId).session(session);
      if (!team) throw httpError("Team not found.", 404);
      if (String(team.captainId) !== String(senderId)) throw httpError("Only the current captain may invite participants.", 403);
      if (team.locked) throw httpError("Invitations cannot be sent while the team roster is locked.", 409);
      if (team.memberIds.length >= 4) throw httpError("A team cannot contain more than four accepted members.", 409);

      const event = await Event.findById(team.eventId).session(session);
      const clock = await festivalClock(session);
      assertOpenCompetition(event, clock);
      const recipient = await User.findOne({ normalizedEmail: recipientEmail, role: "participant" })
        .select("name email academicDivision")
        .session(session);
      if (!recipient) throw httpError("That email does not belong to a registered participant.", 404);
      if (team.memberIds.some((id) => String(id) === String(recipient._id))) {
        throw httpError("This participant is already an accepted team member.", 409);
      }

      await touchParticipantWrites([senderId, recipient._id], session);
      await touchEventWrites(event._id, session);

      const [legacy, activeEntry, otherTeam] = await Promise.all([
        Registration.exists({ participantId: recipient._id, eventId: event._id }).session(session),
        Entry.exists({ eventId: event._id, memberIds: recipient._id, active: true }).session(session),
        Team.exists({ eventId: event._id, memberIds: recipient._id }).session(session)
      ]);
      if (legacy || activeEntry || otherTeam) {
        throw httpError("This participant already has a place, active entry or team membership for this Competition.", 409);
      }

      const created = await Invitation.create([{
        teamId: team._id,
        eventId: event._id,
        eventCode: event.code,
        senderId,
        recipientId: recipient._id,
        recipientEmail,
        tokenHash,
        status: "pending",
        expiresAt: event.closingAt,
        emailDeliveryStatus: "queued"
      }], { session });

      await createTask2Notice({
        recipientId: recipient._id,
        eventId: event._id,
        eventCode: event.code,
        teamId: team._id,
        changeId: "invite-created:" + String(created[0]._id),
        action: "invited",
        title: "Competition team invitation",
        message: "You were invited to join " + team.name + " for Competition " + event.code + ".",
        session
      });

      return {
        invitationId: created[0]._id,
        recipientName: recipient.name,
        recipientEmail,
        eventCode: event.code,
        eventClosingAt: event.closingAt,
        teamName: team.name
      };
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) throw httpError("An outstanding invitation already exists for this participant and team.", 409);
    throw error;
  }

  const delivery = await sendCompetitionInvitationEmail({
    recipientEmail: committed.recipientEmail,
    recipientName: committed.recipientName,
    teamName: committed.teamName,
    eventCode: committed.eventCode,
    token: rawToken,
    expiresAt: committed.eventClosingAt
  });

  await Invitation.updateOne(
    { _id: committed.invitationId },
    { $set: { emailDeliveryStatus: delivery.status, emailLastErrorCode: delivery.errorCode } }
  );

  const saved = await Invitation.findById(committed.invitationId).lean();
  return safeInvitation(saved);
}

export async function listParticipantInvitations(participantId, direction = "all") {
  if (!["received", "sent", "all"].includes(direction)) throw httpError("Invalid invitation direction.", 422);
  const [received, sent] = await Promise.all([
    direction === "sent" ? [] : Invitation.find({ recipientId: participantId }).sort({ createdAt: -1 }).lean(),
    direction === "received" ? [] : Invitation.find({ senderId: participantId }).sort({ createdAt: -1 }).lean()
  ]);
  const items = [...received.map((item) => ({ ...item, direction: "received" })),
    ...sent.map((item) => ({ ...item, direction: "sent" }))];
  items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  return items;
}

export async function revokeInvitation(
  captainId,
  invitationId,
  { sendEmail = sendInvitationRevokedEmail } = {}
) {
  if (!mongoose.isValidObjectId(invitationId)) {
    throw httpError("Invalid invitation identifier.", 400);
  }

  const committed = await withTransaction(async (session) => {
    const invitation = await Invitation.findById(invitationId).session(session);

    if (!invitation) {
      throw httpError("Invitation not found.", 404);
    }

    const team = await Team.findById(invitation.teamId).session(session);

    // The current captain owns revocation authority.
    // The original sender may no longer be captain after a transfer.
    if (!team || String(team.captainId) !== String(captainId)) {
      throw httpError("Only the current team captain may revoke this invitation.", 403);
    }

    if (invitation.status !== "pending") {
      throw httpError("Only an outstanding invitation can be revoked.", 409);
    }

    const event = await Event.findById(invitation.eventId).session(session);
    const clock = await festivalClock(session);

    assertOpenCompetition(event, clock);

    const recipient = await User.findById(invitation.recipientId)
      .select("name email")
      .session(session);

    await touchParticipantWrites(
      [captainId, invitation.recipientId],
      session
    );

    await touchEventWrites(event._id, session);

    invitation.status = "revoked";
    invitation.revokedAt = clock;
    invitation.outcomeActorId = captainId;

    await invitation.save({ session });

    await createTask2Notice({
      recipientId: invitation.recipientId,
      eventId: event._id,
      eventCode: event.code,
      teamId: team._id,
      changeId: "invite-revoked:" + String(invitation._id),
      action: "invitation-revoked",
      title: "Competition invitation revoked",
      message: "Your invitation to join " + team.name + " for " + event.code + " was revoked.",
      session
    });

    return {
      invitation: safeInvitation(invitation),
      recipientEmail: recipient?.email || invitation.recipientEmail,
      recipientName: recipient?.name || "participant",
      teamName: team.name,
      eventCode: event.code
    };
  });

  // The database transaction and persistent notice have committed.
  // Email delivery failure must never roll back the revocation.
  try {
    const delivery = await sendEmail({
      recipientEmail: committed.recipientEmail,
      recipientName: committed.recipientName,
      teamName: committed.teamName,
      eventCode: committed.eventCode
    });

    if (delivery?.status === "failed") {
      console.warn(
        "Invitation revocation email delivery failed:",
        delivery.errorCode
      );
    }
  } catch (emailError) {
    console.warn(
      "Invitation revocation email delivery failed:",
      String(emailError?.code || "SMTP_SEND_FAILED").slice(0, 80)
    );
  }

  return committed.invitation;
}
async function loadRecipientInvitation(token, recipientId, session) {
  if (typeof token !== "string" || token.length < 32 || token.length > 256) {
    throw httpError("Invalid invitation token.", 400);
  }
  const digest = crypto.createHash("sha256").update(token).digest("hex");
  const invitation = await Invitation.findOne({ tokenHash: digest }).select("+tokenHash").session(session);
  if (!invitation) throw httpError("Invitation not found or token is invalid.", 404);
  const tokenBuffer = Buffer.from(invitation.tokenHash, "hex");
  const digestBuffer = Buffer.from(digest, "hex");
  if (tokenBuffer.length !== digestBuffer.length || !crypto.timingSafeEqual(tokenBuffer, digestBuffer)) {
    throw httpError("Invitation token is invalid.", 404);
  }
  if (String(invitation.recipientId) !== String(recipientId)) throw httpError("This invitation belongs to another participant.", 403);
  if (invitation.status !== "pending") throw httpError("This invitation is no longer outstanding.", 409);
  return invitation;
}

export async function acceptInvitation(recipientId, token) {
  return withTransaction(async (session) => {
    const invitation = await loadRecipientInvitation(token, recipientId, session);
    const event = await Event.findById(invitation.eventId).session(session);
    const clock = await festivalClock(session);
    assertOpenCompetition(event, clock);
    const team = await Team.findById(invitation.teamId).session(session);
    if (!team) throw httpError("Team not found.", 404);
    if (team.locked) throw httpError("This team roster is locked.", 409);
    if (team.memberIds.length >= 4) throw httpError("This team already has four accepted members.", 409);
    const recipient = await User.findOne({ _id: recipientId, role: "participant" }).select("name email academicDivision").session(session);
    if (!recipient || recipient.email.toLowerCase() !== invitation.recipientEmail) {
      throw httpError("Invitation recipient account could not be verified.", 403);
    }

    await touchParticipantWrites([...team.memberIds, recipientId], session);
    await touchEventWrites(event._id, session);

    const [legacy, activeEntry, otherTeam] = await Promise.all([
      Registration.exists({ participantId: recipientId, eventId: event._id }).session(session),
      Entry.exists({ eventId: event._id, memberIds: recipientId, active: true }).session(session),
      Team.exists({ eventId: event._id, memberIds: recipientId }).session(session)
    ]);
    if (legacy || activeEntry || otherTeam) {
      throw httpError("You already have a place, active entry or team membership for this Competition.", 409);
    }

    team.memberIds.push(recipientId);
    team.memberSnapshots.push({
      participantId: recipientId,
      name: recipient.name,
      email: recipient.email,
      division: recipient.academicDivision
    });
    await team.save({ session });

    invitation.status = "accepted";
    invitation.acceptedAt = clock;
    invitation.outcomeActorId = recipientId;
    await invitation.save({ session });

    await createTask2Notice({
      recipientId: team.captainId,
      eventId: event._id,
      eventCode: event.code,
      teamId: team._id,
      changeId: "invite-accepted:" + String(invitation._id),
      action: "invitation-accepted",
      title: "Team invitation accepted",
      message: recipient.name + " accepted the invitation to " + team.name + " for " + event.code + ".",
      session
    });
    await expireOtherPendingInvitations({
      event, recipientId, clock, excludeId: invitation._id, session
    });

    return {
      invitation: safeInvitation(invitation),
      team: {
        id: team._id,
        eventCode: team.eventCode,
        name: team.name,
        captainId: team.captainId,
        memberIds: team.memberIds,
        memberSnapshots: team.memberSnapshots,
        locked: team.locked
      }
    };
  });
}

export async function declineInvitation(recipientId, token) {
  return withTransaction(async (session) => {
    const invitation = await loadRecipientInvitation(token, recipientId, session);
    const event = await Event.findById(invitation.eventId).session(session);
    const clock = await festivalClock(session);
    assertOpenCompetition(event, clock);
    await touchParticipantWrites([recipientId], session);
    await touchEventWrites(event._id, session);

    invitation.status = "declined";
    invitation.declinedAt = clock;
    invitation.outcomeActorId = recipientId;
    await invitation.save({ session });

    await createTask2Notice({
      recipientId: invitation.senderId,
      eventId: event._id,
      eventCode: event.code,
      teamId: invitation.teamId,
      changeId: "invite-declined:" + String(invitation._id),
      action: "invitation-declined",
      title: "Team invitation declined",
      message: invitation.recipientEmail + " declined the invitation for " + event.code + ".",
      session
    });
    return safeInvitation(invitation);
  });
}
