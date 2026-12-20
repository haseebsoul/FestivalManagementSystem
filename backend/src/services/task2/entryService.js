import mongoose from "mongoose";

import Event from "../../models/Event.js";
import User from "../../models/User.js";
import Team from "../../models/Team.js";
import Entry from "../../models/Entry.js";
import { findParticipantScheduleConflict } from "../task3/participantScheduleService.js";
import Registration from "../../models/Registration.js";
import Invitation from "../../models/Invitation.js";
import Notification from "../../models/Notification.js";
import {
  withTransaction,
  allocateEventSequence,
  touchParticipantWrites,
  touchEventWrites,
  touchFestivalScheduleWrites,
  isDuplicateKeyError
} from "./transactionService.js";
import { getParticipantConfirmedCount, getEntryMemberAllowances } from "./allowanceService.js";
import { getEventOccupancy, settleWaitingClaims } from "./settlementService.js";
import { lockTeamForEntry, unlockTeamForEntry } from "./rosterLockService.js";
import { createTask2Notice } from "./notificationService.js";
import { ensureInvoiceForConfirmedEntry } from "../task3/billingService.js";
import { settleEntryWithdrawal, settleOpenEventsAfterWithdrawal } from "../task3/settlementTask3Service.js";
import { getFestivalNow } from "./clockProcessor.js";
import { hasVenueSeatsForOneMore } from "../task3/venueCapacityService.js";
import { appendAuditLog } from "../task3/auditService.js";

function httpError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

const DIVISION_RANK = { B: 0, A: 1, C: 2 };

function assertOpen(event, clock) {
  if (!event || event.publicationStatus !== "Published" || event.cancelledAt) throw httpError("Published event not found or the event has been cancelled.", 404);
  if (clock < event.openingAt || clock >= event.closingAt) throw httpError("Registration is not open for this event.", 409);
}

async function expireTeamInvitations(team, event, clock, session) {
  const pending = await Invitation.find({ teamId: team._id, status: "pending" }).session(session);
  for (const invitation of pending) {
    invitation.status = "expired";
    invitation.expiredAt = clock;
    invitation.outcomeActorId = null;
    await invitation.save({ session });
    const changeId = "team-entry-lock-invite-expired:" + String(invitation._id);
    await createTask2Notice({
      recipientId: invitation.recipientId, eventId: event._id, eventCode: event.code,
      teamId: team._id, changeId, action: "invitation-expired",
      title: "Competition invitation expired",
      message: "The team roster was submitted for " + event.code + "; this invitation is no longer available.",
      session
    });
    await createTask2Notice({
      recipientId: invitation.senderId, eventId: event._id, eventCode: event.code,
      teamId: team._id, changeId, action: "invitation-expired",
      title: "Team invitation expired",
      message: "An outstanding invitation expired when the team submitted its entry for " + event.code + ".",
      session
    });
  }
}

async function buildEntryMembers(memberIds, session) {
  const users = await User.find({
    _id: { $in: memberIds },
    role: "participant"
  }).select("name email academicDivision").session(session).lean();

  const byId = new Map(users.map((user) => [String(user._id), user]));
  const ordered = memberIds.map((id) => byId.get(String(id)));
  if (ordered.some((user) => !user || !DIVISION_RANK[user.academicDivision] && user.academicDivision !== "B")) {
    throw httpError("Every entry member must be a registered participant with division A, B or C.", 422);
  }
  return ordered.map((user) => ({
    participantId: user._id,
    name: user.name,
    email: user.email,
    division: user.academicDivision
  }));
}

async function getAvailabilityInSession(event, participantId, clock, session) {
  const occupancy = await getEventOccupancy(event._id, session);
  const queueSize = await Entry.countDocuments({
    eventId: event._id, status: "waiting", active: true
  }).session(session);
  const myEntry = participantId
    ? await Entry.findOne({ eventId: event._id, memberIds: participantId, active: true }).session(session).lean()
    : null;
  const allowance = participantId
    ? await getParticipantConfirmedCount(participantId, session)
    : null;
  return {
    eventCode: event.code,
    format: event.format,
    state: clock < event.openingAt ? "Upcoming" : clock < event.closingAt ? "Open" : "Closed",
    capacity: event.capacity,
    occupied: occupancy.occupied,
    vacancies: Math.max(0, event.capacity - occupancy.occupied),
    queueSize,
    myEntry,
    allowance
  };
}

export async function submitEventEntry(participantId, eventCode, body = {}, idempotencyKey = null) {
  const code = String(eventCode || "").trim().toUpperCase();
  if (!/^[A-Z0-9]{1,30}$/.test(code)) throw httpError("Invalid event code.", 400);
  if (idempotencyKey && (typeof idempotencyKey !== "string" || idempotencyKey.length > 128)) {
    throw httpError("Invalid Idempotency-Key header.", 422);
  }

  try {
    return await withTransaction(async (session) => {
      if (idempotencyKey) {
        const prior = await Entry.findOne({ idempotencyKey }).session(session).lean();
        if (prior) {
          const sameCaptain = String(prior.originalCaptainId) === String(participantId);
          const sameEvent = String(prior.eventCode) === code;
          const sameTeam = String(prior.teamId || "") === String(body.teamId || "");
          if (!sameCaptain || !sameEvent || !sameTeam) {
            throw httpError("Idempotency key is already associated with a different entry request.", 409);
          }
          return { entry: prior, idempotentReplay: true };
        }
      }

      const clock = await getFestivalNow(session);
      const event = await Event.findOne({ code, publicationStatus: "Published", cancelledAt: null }).session(session);
      assertOpen(event, clock);

      let team = null;
      let memberIds = [participantId];
      let captainId = participantId;

      if (event.format === "Competition") {
        if (!mongoose.isValidObjectId(body.teamId)) throw httpError("A valid teamId is required for Competition entry.", 422);
        team = await Team.findOne({ _id: body.teamId, eventId: event._id }).session(session);
        if (!team) throw httpError("Team not found for this Competition.", 404);
        if (String(team.captainId) !== String(participantId)) throw httpError("Only the team captain may submit the Competition entry.", 403);
        if (team.locked) throw httpError("This team roster is already locked by an active entry.", 409);
        if (team.memberIds.length < 2 || team.memberIds.length > 4) {
          throw httpError("A Competition entry must submit all two to four accepted members together.", 422);
        }
        memberIds = team.memberIds.map((id) => id);
        captainId = team.captainId;
      } else if (body.teamId) {
        throw httpError("Workshop entries are individual and cannot include a team.", 422);
      }

      await touchFestivalScheduleWrites(session);
      await touchParticipantWrites(memberIds, session);
      const roster = await buildEntryMembers(memberIds, session);
      const captainSnapshot = roster.find((member) => String(member.participantId) === String(captainId));
      if (!captainSnapshot) throw httpError("Entry captain is not part of the roster.", 422);


      const legacyDuplicate = await Registration.exists({ eventId: event._id, participantId: { $in: memberIds } }).session(session);
      const activeDuplicate = await Entry.exists({ eventId: event._id, memberIds: { $in: memberIds }, active: true }).session(session);
      if (legacyDuplicate || activeDuplicate) {
        throw httpError("A member already has an active entry for this event.", 409);
      }

      // Existing eligible claims get priority before this new application.
      await settleWaitingClaims(session, clock);
      await touchEventWrites(event._id, session);
      const occupancy = await getEventOccupancy(event._id, session);
      const allowances = await getEntryMemberAllowances(memberIds, session);
      const hasVacancy = occupancy.occupied < event.capacity
        && await hasVenueSeatsForOneMore(event, session);

      if (hasVacancy && allowances.some((item) => item.blocked)) {
        throw httpError("A member has already reached the five confirmed-entry allowance.", 409);
      }

      if (hasVacancy) {
        const scheduleConflict = await findParticipantScheduleConflict(
          event._id,
          memberIds,
          session
        );

        if (scheduleConflict) {
          const error = httpError(
            "A participant is already committed to an overlapping scheduled event.",
            409
          );
          error.code = "PARTICIPANT_TIME_CONFLICT";
          error.details = scheduleConflict;
          throw error;
        }
      }

      const sequence = await allocateEventSequence(event._id, session);
      const status = hasVacancy ? "confirmed" : "waiting";
      const entryData = {
        eventId: event._id,
        eventCode: event.code,
        format: event.format,
        teamId: team?._id || null,
        memberIds,
        originalRoster: roster,
        originalCaptainId: captainId,
        originalCaptainSnapshot: captainSnapshot,
        submissionDivision: captainSnapshot.division,
        divisionRankSnapshot: DIVISION_RANK[captainSnapshot.division],
        submittedAt: clock,
        sequence,
        status,
        active: true,
        confirmedAt: status === "confirmed" ? clock : null,
        idempotencyKey: idempotencyKey || null
      };
      const created = await Entry.create([entryData], { session });
      const entry = created[0];
      if (status === "confirmed") await ensureInvoiceForConfirmedEntry(entry._id, session);

      if (team) {
        await lockTeamForEntry(team._id, entry._id, clock, session);
        await expireTeamInvitations(team, event, clock, session);
      }

      const changeId = "entry-initial-decision:" + String(entry._id);
      for (const memberId of memberIds) {
        await createTask2Notice({
          recipientId: memberId,
          eventId: event._id,
          eventCode: event.code,
          entryId: entry._id,
          teamId: team?._id || null,
          changeId,
          action: status,
          title: status === "confirmed" ? "Entry confirmed" : "Waiting-list entry created",
          message: status === "confirmed"
            ? "Your entry for " + event.code + " is Confirmed."
            : "Your entry for " + event.code + " is on the waiting list.",
          session
        });
      }

      return {
        entry: entry.toObject(),
        idempotentReplay: false,
        availability: await getAvailabilityInSession(event, participantId, clock, session)
      };
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) throw httpError("A duplicate active entry or idempotency key was detected.", 409);
    throw error;
  }
}

export async function getParticipantAvailability(participantId, eventCode) {
  const code = String(eventCode || "").trim().toUpperCase();
  const [clock, event] = await Promise.all([
    getFestivalNow(),
    Event.findOne({ code, publicationStatus: "Published", cancelledAt: null }).lean()
  ]);
  if (!event) throw httpError("Published event not found.", 404);
  return readAvailability(event, participantId, clock);
}

async function readAvailability(event, participantId, clock) {
  const [legacyCount, confirmedCount, queueSize, myEntry, allowance] = await Promise.all([
    Registration.countDocuments({ eventId: event._id }),
    Entry.countDocuments({ eventId: event._id, status: "confirmed" }),
    Entry.countDocuments({ eventId: event._id, status: "waiting", active: true }),
    Entry.findOne({ eventId: event._id, memberIds: participantId, active: true }).lean(),
    getParticipantConfirmedCount(participantId)
  ]);
  const occupied = legacyCount + confirmedCount;
  return {
    eventCode: event.code,
    format: event.format,
    state: clock < event.openingAt ? "Upcoming" : clock < event.closingAt ? "Open" : "Closed",
    capacity: event.capacity,
    occupied,
    vacancies: Math.max(0, event.capacity - occupied),
    queueSize,
    myEntry,
    allowance
  };
}

export async function getParticipantEventAvailability(participantId, eventCode) {
  const code = String(eventCode || "").trim().toUpperCase();
  const [clock, event] = await Promise.all([
    getFestivalNow(),
    Event.findOne({ code, publicationStatus: "Published", cancelledAt: null }).lean()
  ]);
  if (!event) throw httpError("Published event not found.", 404);
  return readAvailability(event, participantId, clock);
}

export async function getParticipantAllowance(participantId) {
  return getParticipantConfirmedCount(participantId);
}

export async function getParticipantEntryHistory(participantId) {
  const [entries, legacy] = await Promise.all([
    Entry.find({ memberIds: participantId }).sort({ submittedAt: -1 }).lean(),
    Registration.find({ participantId }).populate({ path: "eventId", select: "code title format" }).sort({ registeredAt: -1 }).lean()
  ]);
  return {
    entries,
    legacyRegistrations: legacy.filter((item) => item.eventId).map((item) => ({
      id: item._id,
      legacy: true,
      eventCode: item.eventId.code,
      title: item.eventId.title,
      format: item.eventId.format,
      registeredAt: item.registeredAt,
      status: "confirmed",
      originalRoster: null,
      originalCaptainId: null
    }))
  };
}

export async function getParticipantTask2Overview(participantId) {
  const [history, allowance] = await Promise.all([
    getParticipantEntryHistory(participantId),
    getParticipantAllowance(participantId)
  ]);
  return {
    confirmedEntryCount: allowance.confirmedCount,
    allowanceLimit: 5,
    remainingAllowance: allowance.remaining,
    entries: history.entries,
    legacyRegistrations: history.legacyRegistrations
  };
}

export async function withdrawEntry({ entryId, actorId, ownerId = null, adminId = null, reason = null }) {
  if (!mongoose.isValidObjectId(entryId)) throw httpError("Invalid entry identifier.", 400);
  const normalizedReason = String(reason || "").trim();
  if (normalizedReason.length > 1000) throw httpError("A withdrawal reason of at most 1,000 characters is allowed.", 422);

  return withTransaction(async (session) => {
    const entry = await Entry.findById(entryId).session(session);
    if (!entry) throw httpError("Entry not found.", 404);

    const event = await Event.findById(entry.eventId).session(session);
    if (!event) throw httpError("Event not found.", 404);

    // Authorization must precede inactive-entry handling and time-window checks.
    const isOwner = Boolean(
      ownerId && String(event.organizerId) === String(ownerId)
    );
    const isParticipant =
      String(entry.originalCaptainId) === String(actorId);
    const isAdmin = Boolean(adminId);

    if (!isOwner && !isParticipant && !isAdmin) {
      throw httpError(
        "Only the workshop entrant, recorded team captain or event owner may withdraw this entry.",
        403
      );
    }

    // An authorized repeat request receives only a minimal, privacy-safe result.
    if (
      entry.status === "withdrawn" ||
      entry.status === "expired" ||
      !entry.active
    ) {
      return {
        id: String(entry._id),
        status: entry.status,
        unchanged: true
      };
    }

    const clock = await getFestivalNow(session);

    if (clock < event.openingAt || clock >= event.closingAt) {
      throw httpError(
        "An active entry may be withdrawn only before registration closes.",
        409
      );
    }

    if ((isOwner || isAdmin) && !normalizedReason) {
      throw httpError("An organizer or administrator must provide a withdrawal reason.", 422);
    }

    await touchFestivalScheduleWrites(session);
    await touchParticipantWrites(entry.memberIds, session);
    await touchEventWrites(event._id, session);
    const beforeStatus = entry.status;
    const withdrawalType = isAdmin ? "admin" : isOwner ? "organizer" : "voluntary";
    const withdrawalSettlement = await settleEntryWithdrawal({
      entryId: entry._id,
      withdrawalType,
      session, reason: normalizedReason || null
    });
    entry.status = "withdrawn";
    entry.active = false;
    entry.withdrawnAt = clock;
    entry.withdrawnBy = actorId;
    entry.withdrawalReason = normalizedReason || null;
    await entry.save({ session });
    await appendAuditLog({
      actorType: "user", actorId, action: "entry.withdrawn",
      resourceType: "Entry", resourceId: entry._id,
      before: { status: beforeStatus },
      after: {
        status: "withdrawn", withdrawalType, reason: normalizedReason || null,
        refundEntitlementPaisa: withdrawalSettlement?.entitlementPaisa ?? null
      },
      metadata: { eventId: String(event._id), eventCode: event.code, entryId: String(entry._id) },
      session
    });

    await unlockTeamForEntry(entry.teamId, entry._id, clock, session);

    const changeId = "entry-withdrawn:" + String(entry._id);
    for (const memberId of entry.memberIds) {
      await createTask2Notice({
        recipientId: memberId,
        eventId: event._id,
        eventCode: event.code,
        entryId: entry._id,
        teamId: entry.teamId,
        changeId,
        action: "withdrawn",
        reason: isOwner || isAdmin ? normalizedReason : null,
        title: "Festival entry withdrawn",
        message: isAdmin
          ? "Your entry for " + event.code + " was withdrawn by a festival administrator. Reason: " + normalizedReason
          : isOwner
            ? "Your entry for " + event.code + " was withdrawn by the event owner. Reason: " + normalizedReason
            : "Your entry for " + event.code + " was withdrawn.",
        session
      });
    }

    const settlement = await settleOpenEventsAfterWithdrawal(session, clock);
    return {
      entry: entry.toObject(),
      unchanged: false,
      promotedEntries: settlement.promotedEntries
    };
  });
}

export async function getOrganizerEventEntryInspection(organizerId, eventCode) {
  const code = String(eventCode || "").trim().toUpperCase();
  const [clock, event] = await Promise.all([
    getFestivalNow(),
    Event.findOne({ code, organizerId }).lean()
  ]);
  if (!event) throw httpError("Event not found or you do not own it.", 404);

  const [legacyCount, confirmed, waiting, legacyEntries] = await Promise.all([
    Registration.countDocuments({ eventId: event._id }),
    Entry.find({ eventId: event._id, status: "confirmed" }).sort({ confirmedAt: 1, sequence: 1 }).lean(),
    Entry.find({ eventId: event._id, status: "waiting", active: true })
      .sort({ divisionRankSnapshot: 1, submittedAt: 1, sequence: 1 }).lean(),
    Registration.find({ eventId: event._id }).populate({ path: "participantId", select: "name email academicDivision" }).lean()
  ]);

  const blockersFor = async (entry) => {
    const allowances = await getEntryMemberAllowances(entry.memberIds);
    return allowances.filter((item) => item.blocked).map((item) => {
      const snapshot = entry.originalRoster.find((member) => String(member.participantId) === String(item.participantId));
      return {
        participantId: item.participantId,
        name: snapshot?.name || "Participant",
        email: snapshot?.email || null,
        confirmedCount: item.confirmedCount,
        limit: 5
      };
    });
  };

  const claims = [];
  for (const entry of waiting) {
    claims.push({ entry, blockingMembers: await blockersFor(entry) });
  }

  const occupied = legacyCount + confirmed.length;
  return {
    event: {
      id: event._id,
      code: event.code,
      title: event.title,
      format: event.format,
      capacity: event.capacity,
      fee: event.fee,
      state: clock < event.openingAt ? "Upcoming"
        : clock < event.closingAt ? "Open" : "Closed"
    },
    capacity: event.capacity,
    occupied,
    vacancies: Math.max(0, event.capacity - occupied),
    queueSize: waiting.length,
    legacyRegistrations: legacyEntries.map((item) => ({
      id: item._id,
      participant: item.participantId,
      registeredAt: item.registeredAt,
      legacy: true
    })),
    confirmedEntries: confirmed,
    waitingClaims: claims
  };
}

export async function withdrawEntryAsOwner(organizerId, eventCode, entryId, reason) {
  const code = String(eventCode || "").trim().toUpperCase();
  const event = await Event.findOne({ code, organizerId }).select("_id").lean();
  if (!event) throw httpError("Event not found or you do not own it.", 404);
  return withdrawEntry({ entryId, actorId: organizerId, ownerId: organizerId, reason });
}
