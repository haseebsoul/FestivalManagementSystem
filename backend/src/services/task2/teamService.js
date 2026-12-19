import mongoose from "mongoose";
import crypto from "node:crypto";

import Event from "../../models/Event.js";
import Festival from "../../models/Festival.js";
import Invitation from "../../models/Invitation.js";
import Registration from "../../models/Registration.js";
import Entry from "../../models/Entry.js";
import Team from "../../models/Team.js";
import User from "../../models/User.js";
import { withTransaction, touchEventWrites, touchParticipantWrites, isDuplicateKeyError } from "./transactionService.js";
import { createTask2Notice } from "./notificationService.js";

function httpError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function requireOpenCompetition(event, clock) {
  if (!event || event.publicationStatus !== "Published" || event.format !== "Competition") {
    throw httpError("A published Competition was not found.", 404);
  }
  if (new Date(clock) < event.openingAt || new Date(clock) >= event.closingAt) {
    throw httpError("Team membership is available only while Competition registration is open.", 409);
  }
}

async function getFestivalClock(session) {
  const festival = await Festival.findOne({ profileId: "P27" }).session(session).lean();
  if (!festival) throw httpError("Festival has not been configured.", 503);
  return festival.festivalClockAt;
}

async function expireReceivedInvitations({ event, participantId, clock, session }) {
  const pending = await Invitation.find({
    eventId: event._id,
    recipientId: participantId,
    status: "pending"
  }).session(session);

  for (const invitation of pending) {
    invitation.status = "expired";
    invitation.expiredAt = clock;
    invitation.outcomeActorId = participantId;
    await invitation.save({ session });

    const changeId = "invite-expired:" + String(invitation._id);
    await createTask2Notice({
      recipientId: invitation.recipientId,
      eventId: event._id,
      eventCode: event.code,
      teamId: invitation.teamId,
      changeId,
      action: "invitation-expired",
      title: "Competition invitation expired",
      message: "An outstanding invitation expired because you joined or formed another team for " + event.code + ".",
      session
    });
    await createTask2Notice({
      recipientId: invitation.senderId,
      eventId: event._id,
      eventCode: event.code,
      teamId: invitation.teamId,
      changeId,
      action: "invitation-expired",
      title: "Team invitation expired",
      message: "An outstanding invitation to " + invitation.recipientEmail + " expired after they joined or formed another team for " + event.code + ".",
      session
    });
  }
}

function serializeTeam(team, entry = null) {
  return {
    id: team._id,
    eventCode: team.eventCode,
    name: team.name,
    captainId: team.captainId,
    memberIds: team.memberIds,
    memberSnapshots: team.memberSnapshots,
    locked: team.locked,
    lockedAt: team.lockedAt,
    unlockedAt: team.unlockedAt,
    registrationStatus: entry?.status || null,
    entryId: entry?._id || null,
    createdAt: team.createdAt,
    updatedAt: team.updatedAt
  };
}

async function findLatestEntry(teamId, session) {
  return Entry.findOne({ teamId }).sort({ submittedAt: -1 }).session(session).lean();
}

export async function createTeam(participantId, eventCode, name) {
  const code = String(eventCode || "").trim().toUpperCase();
  const teamName = String(name || "").trim();
  if (!/^[A-Z0-9]{1,30}$/.test(code)) throw httpError("Invalid Competition code.", 422);
  if (teamName.length < 2 || teamName.length > 80) throw httpError("Team name must contain 2 to 80 characters.", 422);

  try {
    return await withTransaction(async (session) => {
      await touchParticipantWrites([participantId], session);
      const clock = await getFestivalClock(session);
      const event = await Event.findOne({ code, publicationStatus: "Published" }).session(session);
      requireOpenCompetition(event, clock);
      await touchEventWrites(event._id, session);

      const legacy = await Registration.exists({ participantId, eventId: event._id }).session(session);
      const activeEntry = await Entry.exists({
        eventId: event._id, memberIds: participantId, active: true
      }).session(session);
      const existingTeam = await Team.findOne({
        eventId: event._id, memberIds: participantId
      }).session(session);

      if (legacy || activeEntry || existingTeam) {
        throw httpError("You already have a registration or team membership for this Competition.", 409);
      }

      const captain = await User.findOne({ _id: participantId, role: "participant" })
        .select("name email academicDivision")
        .session(session);
      if (!captain) throw httpError("Participant account not found.", 404);

      const team = await Team.create([{
        eventId: event._id,
        eventCode: event.code,
        name: teamName,
        captainId: participantId,
        memberIds: [participantId],
        memberSnapshots: [{
          participantId,
          name: captain.name,
          email: captain.email,
          division: captain.academicDivision
        }]
      }], { session });

      await expireReceivedInvitations({ event, participantId, clock, session });
      return serializeTeam(team[0]);
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) throw httpError("You already belong to a team for this Competition, or that team name is taken.", 409);
    throw error;
  }
}

export async function listParticipantTeams(participantId) {
  const teams = await Team.find({ memberIds: participantId }).sort({ updatedAt: -1 }).lean();
  const result = [];
  for (const team of teams) {
    const entry = await Entry.findOne({ teamId: team._id }).sort({ submittedAt: -1 }).lean();
    result.push(serializeTeam(team, entry));
  }
  return result;
}

export async function getParticipantTeam(participantId, teamId) {
  if (!mongoose.isValidObjectId(teamId)) throw httpError("Invalid team identifier.", 400);
  const team = await Team.findOne({ _id: teamId, memberIds: participantId }).lean();
  if (!team) throw httpError("Team not found.", 404);
  const entry = await Entry.findOne({ teamId: team._id }).sort({ submittedAt: -1 }).lean();
  return serializeTeam(team, entry);
}

export async function leaveTeam(participantId, teamId) {
  if (!mongoose.isValidObjectId(teamId)) throw httpError("Invalid team identifier.", 400);

  return withTransaction(async (session) => {
    const team = await Team.findById(teamId).session(session);
    if (!team || !team.memberIds.some((id) => String(id) === String(participantId))) {
      throw httpError("Team not found.", 404);
    }
    await touchParticipantWrites([participantId], session);
    const event = await Event.findById(team.eventId).session(session);
    const clock = await getFestivalClock(session);
    requireOpenCompetition(event, clock);
    await touchEventWrites(event._id, session);

    if (team.locked) throw httpError("The accepted roster is locked by an active entry.", 409);
    if (String(team.captainId) === String(participantId)) {
      throw httpError("A captain must transfer leadership before leaving the team.", 409);
    }

    team.memberIds = team.memberIds.filter((id) => String(id) !== String(participantId));
    team.memberSnapshots = team.memberSnapshots.filter((member) => String(member.participantId) !== String(participantId));
    await team.save({ session });
    return serializeTeam(team);
  });
}

export async function transferTeamCaptain(participantId, teamId, newCaptainId) {
  if (!mongoose.isValidObjectId(teamId) || !mongoose.isValidObjectId(newCaptainId)) {
    throw httpError("Invalid team or new captain identifier.", 400);
  }

  return withTransaction(async (session) => {
    const team = await Team.findById(teamId).session(session);
    if (!team) throw httpError("Team not found.", 404);
    if (String(team.captainId) !== String(participantId)) throw httpError("Only the current captain may transfer leadership.", 403);

    await touchParticipantWrites([participantId, newCaptainId], session);
    const event = await Event.findById(team.eventId).session(session);
    const clock = await getFestivalClock(session);
    requireOpenCompetition(event, clock);
    await touchEventWrites(event._id, session);

    if (team.locked) throw httpError("Leadership cannot change while the roster is locked.", 409);
    if (!team.memberIds.some((id) => String(id) === String(newCaptainId))) {
      throw httpError("The new captain must be an accepted team member.", 422);
    }

    team.captainId = newCaptainId;
    await team.save({ session });
    return serializeTeam(team);
  });
}
