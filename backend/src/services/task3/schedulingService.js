import mongoose from "mongoose";
import { createHash, randomUUID } from "node:crypto";

import Event from "../../models/Event.js";
import Entry from "../../models/Entry.js";
import Festival from "../../models/Festival.js";
import Venue from "../../models/Venue.js";
import Session, { ScheduleIdempotency } from "../../models/Session.js";
import {
  withTransaction,
  touchFestivalScheduleWrites,
  touchEventWrites,
  touchJudgeAssignmentWrites,
  touchParticipantWrites
} from "../task2/transactionService.js";
import { createTask2Notice } from "../task2/notificationService.js";
import { settleOpenEventsAfterScheduleChange } from "./settlementTask3Service.js";
import Attendance from "../../models/Attendance.js";
import JudgeAssignment from "../../models/JudgeAssignment.js";

function httpError(message, statusCode = 400, code = null, details = null) {
  const error = new Error(message);
  error.statusCode = statusCode;
  if (code) error.code = code;
  if (details) error.details = details;
  return error;
}

function requireObjectId(value, label) {
  if (!mongoose.isValidObjectId(value)) {
    throw httpError(`Invalid ${label}.`, 400, "INVALID_IDENTIFIER");
  }
}

function normalizeVenueInput(input = {}) {
  const code = String(input.code || "").trim().toUpperCase();
  const name = String(input.name || "").trim();
  const location = String(input.location || "").trim();
  const capacity = Number(input.capacity);
  const facilities = Array.isArray(input.facilities)
    ? [...new Set(input.facilities.map((item) => String(item).trim()).filter(Boolean))]
    : [];

  if (!/^[A-Z0-9][A-Z0-9_-]{1,63}$/.test(code)) {
    throw httpError("Venue code must contain 2 to 64 uppercase letters, digits, underscores or hyphens.", 422, "INVALID_INPUT");
  }
  if (name.length < 2 || name.length > 120) {
    throw httpError("Venue name must contain 2 to 120 characters.", 422);
  }
  if (location.length < 2 || location.length > 250) {
    throw httpError("Venue location must contain 2 to 250 characters.", 422);
  }
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 10000) {
    throw httpError("Venue capacity must be a whole number between 1 and 10,000.", 422);
  }
  if (facilities.length > 30 || facilities.some((item) => item.length > 80)) {
    throw httpError("A venue may have at most 30 facilities, each no longer than 80 characters.", 422);
  }

  return { code, name, location, capacity, facilities };
}

function parseScheduleInput(input = {}) {
  const startsAt = new Date(input.startsAt);
  const endsAt = new Date(input.endsAt);

  if (
    !input.startsAt ||
    !input.endsAt ||
    Number.isNaN(startsAt.getTime()) ||
    Number.isNaN(endsAt.getTime())
  ) {
    throw httpError("Valid session start and end dates are required.", 422);
  }

  if (startsAt >= endsAt) {
    throw httpError("Session end time must be later than its start time.", 422);
  }

  return { startsAt, endsAt };
}

function requireExpectedVersion(value) {
  const version = Number(value);
  if (!Number.isInteger(version) || version < 0) {
    throw httpError("A valid expectedVersion is required.", 422, "INVALID_VERSION");
  }
  return version;
}

function requireIdempotencyKey(value) {
  const key = String(value || "").trim();
  if (!key || key.length > 128) {
    throw httpError("A valid Idempotency-Key header is required.", 422, "IDEMPOTENCY_KEY_REQUIRED");
  }
  return key;
}

function hashRequest(value) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

function assertSameIdempotentRequest(record, actorId, operation, requestHash) {
  if (
    String(record.actorId) !== String(actorId) ||
    record.operation !== operation ||
    record.requestHash !== requestHash
  ) {
    throw httpError(
      "This Idempotency-Key has already been used for a different request.",
      409,
      "IDEMPOTENCY_KEY_REUSED"
    );
  }

  return { ...record.response, idempotentReplay: true };
}

async function findIdempotentResult(key, actorId, operation, requestHash, session) {
  const record = await ScheduleIdempotency.findOne({ key }).session(session).lean();
  if (!record) return null;
  return assertSameIdempotentRequest(record, actorId, operation, requestHash);
}

async function saveIdempotentResult(
  { key, actorId, operation, requestHash, response },
  session
) {
  await ScheduleIdempotency.updateOne(
    { key },
    { $setOnInsert: { key, actorId, operation, requestHash, response } },
    { upsert: true, session }
  );
}

async function getFestival(session) {
  const festival = await Festival.findOne({ profileId: "P27" }).session(session).lean();
  if (!festival) throw httpError("Festival has not been configured.", 503, "FESTIVAL_NOT_CONFIGURED");
  return festival;
}

function assertWithinFestivalDates(startsAt, endsAt, festival) {
  const firstDay = new Date(festival.firstFestivalDate);
  const festivalEnd = new Date(firstDay.getTime() + 3 * 24 * 60 * 60 * 1000);

  if (startsAt < firstDay || endsAt > festivalEnd) {
    throw httpError(
      "Scheduled sessions must fit within the three official festival days.",
      422,
      "OUTSIDE_FESTIVAL_DATES"
    );
  }
}

function pktParts(value) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Karachi", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23"
  }).formatToParts(new Date(value));
  return Object.fromEntries(parts.filter((part) => part.type !== "literal").map((part) => [part.type, part.value]));
}
function assertVenueHours(startsAt, endsAt) {
  const start = pktParts(startsAt), end = pktParts(endsAt);
  if (Number(start.minute) % 30 !== 0 || Number(end.minute) % 30 !== 0) {
    throw httpError("Session times must use 00 or 30 minute increments in Pakistan time.", 422, "INVALID_TIME_INCREMENT");
  }
  const startMinutes = Number(start.hour) * 60 + Number(start.minute);
  const endMinutes = Number(end.hour) * 60 + Number(end.minute);
  const sameDay = start.year === end.year && start.month === end.month && start.day === end.day;
  if (!sameDay || startMinutes < 540 || startMinutes > 1080 || endMinutes < 540 || endMinutes > 1080) {
    throw httpError("Sessions must start and end between 09:00 and 18:00 PKT on the same festival day.", 422, "OUTSIDE_VENUE_HOURS");
  }
}
async function assertNoJudgeOverlap(event, startsAt, endsAt, session) {
  const assignments = await JudgeAssignment.find({ eventId: event._id, status: "active" }).select("judgeId").session(session).lean();
  const judgeIds = [...new Set(assignments.map(item => String(item.judgeId)))];
  if (!judgeIds.length) return;
  const otherSessions = await Session.find({ eventId: { $ne: event._id }, startsAt: { $lt: endsAt }, endsAt: { $gt: startsAt } }).select("eventId startsAt endsAt").session(session).lean();
  if (!otherSessions.length) return;
  const eventIds = [...new Set(otherSessions.map(item => String(item.eventId)))];
  const conflicting = await JudgeAssignment.find({ eventId: { $in: eventIds }, judgeId: { $in: judgeIds }, status: "active" }).select("judgeId eventId").session(session).lean();
  if (!conflicting.length) return;
  const assignment = conflicting[0];
  const conflictSession = otherSessions.find(item => String(item.eventId) === String(assignment.eventId));
  throw httpError("An assigned judge is already scheduled during this time.", 409, "JUDGE_TIME_CONFLICT", {
    judgeId: String(assignment.judgeId), startsAt: conflictSession.startsAt, endsAt: conflictSession.endsAt
  });
}

async function assertNoParticipantOverlap(event, startsAt, endsAt, session) {
  const entries = await Entry.find({ eventId: event._id, status: "confirmed" }).select("memberIds").session(session).lean();
  const memberIds = [...new Set(entries.flatMap((entry) => entry.memberIds.map(String)))];
  if (!memberIds.length) return;
  const otherEntries = await Entry.find({ eventId: { $ne: event._id }, status: "confirmed", memberIds: { $in: memberIds } })
    .select("eventId").session(session).lean();
  const eventIds = [...new Set(otherEntries.map((entry) => String(entry.eventId)))];
  if (!eventIds.length) return;
  const conflict = await Session.findOne({ eventId: { $in: eventIds }, startsAt: { $lt: endsAt }, endsAt: { $gt: startsAt } })
    .select("_id startsAt endsAt").session(session).lean();
  if (conflict) throw httpError("A confirmed participant is already scheduled during this time.", 409, "PARTICIPANT_TIME_CONFLICT", {
    conflictSessionId: String(conflict._id), startsAt: conflict.startsAt, endsAt: conflict.endsAt
  });
}
async function notifyConfirmedRoster(event, operation, session) {
  const entries = await Entry.find({ eventId: event._id, status: "confirmed" }).select("_id memberIds").session(session).lean();
  const changeId = randomUUID();
  for (const entry of entries) for (const recipientId of entry.memberIds) {
    await createTask2Notice({
      recipientId, eventId: event._id, eventCode: event.code, entryId: entry._id, changeId,
      action: operation === "schedule" ? "scheduled" : "rescheduled",
      title: operation === "schedule" ? "Event scheduled" : "Event schedule updated",
      message: operation === "schedule" ? "Your confirmed event " + event.code + " has been added to the festival program." : "The schedule for your confirmed event " + event.code + " has changed.",
      session
    });
  }
}
function requiredVenueSeats(event) {
  return event.format === "Competition"
    ? event.capacity * 4
    : event.capacity;
}

async function findPublishedOwnedEvent(eventId, organizerId, session) {
  requireObjectId(eventId, "event identifier");

  const event = await Event.findOne({
    _id: eventId,
    organizerId,
    publicationStatus: "Published",
    cancelledAt: null
  }).session(session).lean();

  if (!event) {
    throw httpError(
      "Published event not found or you do not own it.",
      404,
      "EVENT_NOT_FOUND_OR_NOT_OWNED"
    );
  }

  return event;
}

async function findAvailableVenue(venueId, event, session) {
  requireObjectId(venueId, "venue identifier");

  const venue = await Venue.findOne({
    _id: venueId,
    active: true
  }).session(session);

  if (!venue) {
    throw httpError("Active venue not found.", 404, "VENUE_NOT_FOUND");
  }

  const requiredSeats = requiredVenueSeats(event);
  if (venue.capacity < requiredSeats) {
    throw httpError(
      `This event requires a venue capacity of at least ${requiredSeats}.`,
      409,
      "VENUE_CAPACITY_INSUFFICIENT"
    );
  }

  return venue;
}

async function assertNoVenueOverlap({
  venueId,
  startsAt,
  endsAt,
  excludeSessionId = null,
  session
}) {
  const query = {
    venueId,
    startsAt: { $lt: endsAt },
    endsAt: { $gt: startsAt }
  };

  if (excludeSessionId) query._id = { $ne: excludeSessionId };

  const conflict = await Session.findOne(query).session(session).lean();
  if (conflict) {
    throw httpError(
      "The selected venue is already allocated during this time.",
      409,
      "VENUE_TIME_CONFLICT"
    );
  }
}

async function bumpVenueVersion(venueId, expectedVersion, session) {
  const venue = await Venue.findOneAndUpdate(
    { _id: venueId, version: expectedVersion },
    { $inc: { version: 1 } },
    { new: true, session }
  );

  if (!venue) {
    throw httpError(
      "The venue allocation changed. Reload the schedule and try again.",
      409,
      "STALE_VERSION"
    );
  }

  return venue;
}

function serializeSession(sessionDocument, event = null, venue = null) {
  const session = typeof sessionDocument.toObject === "function"
    ? sessionDocument.toObject()
    : sessionDocument;

  return {
    id: String(session._id),
    eventId: String(session.eventId),
    eventCode: event?.code || session.eventCode || null,
    eventTitle: event?.title || session.eventTitle || null,
    format: event?.format || session.format || null,
    venueId: String(session.venueId),
    venueName: venue?.name || session.venueName || null,
    venueLocation: venue?.location || session.venueLocation || null,
    startsAt: session.startsAt,
    endsAt: session.endsAt,
    assignedBy: String(session.assignedBy),
    version: session.version,
    createdAt: session.createdAt,
    updatedAt: session.updatedAt
  };
}

async function allocateEvent({
  operation,
  eventId,
  organizerId,
  venueId,
  startsAt,
  endsAt,
  expectedVersion,
  expectedVenueVersion,
  idempotencyKey
}) {
  requireObjectId(eventId, "event identifier");
  requireObjectId(organizerId, "organizer identifier");

  const key = requireIdempotencyKey(idempotencyKey);
  const version = requireExpectedVersion(expectedVersion);
  const venueVersion = requireExpectedVersion(expectedVenueVersion);
  const schedule = parseScheduleInput({ startsAt, endsAt });

  requireObjectId(venueId, "venue identifier");

  const request = {
    operation,
    eventId: String(eventId),
    organizerId: String(organizerId),
    venueId: String(venueId),
    startsAt: schedule.startsAt.toISOString(),
    endsAt: schedule.endsAt.toISOString(),
    expectedVersion: version,
    expectedVenueVersion: venueVersion
  };
  const requestHash = hashRequest(request);

  return withTransaction(async (session) => {
    const replay = await findIdempotentResult(
      key,
      organizerId,
      operation,
      requestHash,
      session
    );
    if (replay) return replay;

    // Serialize schedule changes against entry creation and queue promotion.
    await touchFestivalScheduleWrites(session);

    // Serialize this event against cancellation, registration and assignment mutations.
    await touchEventWrites(eventId, session);

    const event = await findPublishedOwnedEvent(eventId, organizerId, session);
    const festival = await getFestival(session);
    assertWithinFestivalDates(schedule.startsAt, schedule.endsAt, festival);
    assertVenueHours(schedule.startsAt, schedule.endsAt);

    // Snapshot the current conflict sets inside this transaction.
    const confirmedEntries = await Entry.find({
      eventId,
      status: "confirmed"
    })
      .select("memberIds")
      .session(session)
      .lean();

    const activeAssignments = await JudgeAssignment.find({
      eventId,
      status: "active"
    })
      .select("judgeId")
      .session(session)
      .lean();

    const participantIds = [
      ...new Set(
        confirmedEntries.flatMap((entry) =>
          (entry.memberIds || []).map(String)
        )
      )
    ];

    const judgeIds = activeAssignments.map((assignment) =>
      String(assignment.judgeId)
    );

    // Match the established cancellation/assignment order: Event -> Judge -> Participant.
    await touchJudgeAssignmentWrites(judgeIds, session);
    await touchParticipantWrites(participantIds, session);

    // Run overlap checks only after acquiring the shared write points.
    await assertNoParticipantOverlap(event, schedule.startsAt, schedule.endsAt, session);
    await assertNoJudgeOverlap(event, schedule.startsAt, schedule.endsAt, session);

    const currentSession = await Session.findOne({ eventId }).session(session);
    if (operation === "schedule" && currentSession) {
      throw httpError("This event already has a scheduled session. Use the move operation.", 409, "EVENT_ALREADY_SCHEDULED");
    }
    if (operation === "move" && !currentSession) {
      throw httpError("This event does not have a scheduled session to move.", 404, "SESSION_NOT_FOUND");
    }
    if (currentSession && (event.attendanceOpenedAt || await Attendance.exists({ eventId }).session(session))) {
      throw httpError("The event session and roster are locked because attendance has opened.", 409, "ATTENDANCE_LOCKED");
    }
    if (currentSession && currentSession.version !== version) {
      throw httpError(
        "The event allocation changed. Reload the schedule and try again.",
        409,
        "STALE_VERSION"
      );
    }
    if (!currentSession && version !== 0) {
      throw httpError(
        "A new event allocation must start with expectedVersion 0.",
        409,
        "STALE_VERSION"
      );
    }

    const targetVenue = await findAvailableVenue(venueId, event, session);

    await assertNoVenueOverlap({
      venueId,
      startsAt: schedule.startsAt,
      endsAt: schedule.endsAt,
      excludeSessionId: currentSession?._id || null,
      session
    });

    const venueIdsToLock = [...new Set([
      String(venueId),
      ...(currentSession ? [String(currentSession.venueId)] : [])
    ])].sort();

    let lockedTargetVenue = null;

    for (const id of venueIdsToLock) {
      const expected = id === String(venueId)
        ? venueVersion
        : Number((await Venue.findById(id).session(session).lean())?.version);

      if (!Number.isInteger(expected)) {
        throw httpError("The currently allocated venue could not be found.", 409, "VENUE_NOT_FOUND");
      }

      const lockedVenue = await bumpVenueVersion(id, expected, session);
      if (id === String(venueId)) lockedTargetVenue = lockedVenue;
    }

    let savedSession;

    if (currentSession) {
      savedSession = await Session.findOneAndUpdate(
        { _id: currentSession._id, version },
        {
          $set: {
            venueId,
            startsAt: schedule.startsAt,
            endsAt: schedule.endsAt,
            assignedBy: organizerId
          },
          $inc: { version: 1 }
        },
        { new: true, session, runValidators: true }
      );

      if (!savedSession) {
        throw httpError(
          "The event allocation changed. Reload the schedule and try again.",
          409,
          "STALE_VERSION"
        );
      }
    } else {
      const created = await Session.create(
        [{
          eventId,
          venueId,
          startsAt: schedule.startsAt,
          endsAt: schedule.endsAt,
          assignedBy: organizerId,
          version: 1
        }],
        { session }
      );
      savedSession = created[0];
    }

    await settleOpenEventsAfterScheduleChange(session);
    await notifyConfirmedRoster(event, operation, session);

    const response = {
      session: serializeSession(savedSession, event, lockedTargetVenue),
      idempotentReplay: false
    };

    await saveIdempotentResult({
      key,
      actorId: organizerId,
      operation,
      requestHash,
      response
    }, session);

    return response;
  });
}

export async function createVenue(input) {
  const venueData = normalizeVenueInput(input);

  try {
    return await Venue.create(venueData);
  } catch (error) {
    if (error?.code === 11000) {
      const duplicateCode = String(error.message || "").includes("unique_venue_code") || Boolean(error.keyPattern?.code);
      throw httpError(duplicateCode ? "A venue with this code already exists." : "A venue with this name already exists.", 409,
        duplicateCode ? "DUPLICATE_VENUE_CODE" : "DUPLICATE_VENUE_NAME");
    }
    throw error;
  }
}

export async function listVenues({ includeInactive = false } = {}) {
  const filter = includeInactive ? {} : { active: true };
  return Venue.find(filter).sort({ name: 1 }).lean();
}

export async function updateVenue(venueId, input, expectedVersion) {
  requireObjectId(venueId, "venue identifier");
  const version = requireExpectedVersion(expectedVersion);
  const venueData = normalizeVenueInput(input);

  try {
    return await withTransaction(async (session) => {
      const allocations = await Session.find({ venueId }).populate("eventId", "format capacity attendanceOpenedAt").session(session);
      for (const allocation of allocations) {
        const event = allocation.eventId;
        if (event && (event.attendanceOpenedAt || await Attendance.exists({ eventId: event._id }).session(session))) {
          throw httpError("Venue details are locked because attendance has opened for an allocated event.", 409, "ATTENDANCE_LOCKED");
        }
        const required = event ? requiredVenueSeats(event) : Number.POSITIVE_INFINITY;
        if (venueData.capacity < required) throw httpError("Venue capacity cannot be reduced below an existing allocation requirement.", 409, "VENUE_CAPACITY_IN_USE");
      }
      const venue = await Venue.findOneAndUpdate({ _id: venueId, version },
        { $set: venueData, $inc: { version: 1 } }, { new: true, runValidators: true, session });
      if (!venue) throw httpError("The venue changed. Reload it before saving again.", 409, "STALE_VERSION");
      return venue;
    });
  } catch (error) {
    if (error?.code === 11000) {
      const duplicateCode = String(error.message || "").includes("unique_venue_code") || Boolean(error.keyPattern?.code);
      throw httpError(
        duplicateCode ? "A venue with this code already exists." : "A venue with this name already exists.",
        409,
        duplicateCode ? "DUPLICATE_VENUE_CODE" : "DUPLICATE_VENUE_NAME"
      );
    }
    throw error;
  }
}

export async function deactivateVenue(venueId, expectedVersion) {
  requireObjectId(venueId, "venue identifier");
  const version = requireExpectedVersion(expectedVersion);

  return withTransaction(async (session) => {
    const allocatedSession = await Session.findOne({ venueId }).session(session).lean();
    if (allocatedSession) {
      throw httpError(
        "A venue with a scheduled event cannot be deactivated.",
        409,
        "VENUE_HAS_ALLOCATIONS"
      );
    }

    const venue = await Venue.findOneAndUpdate(
      { _id: venueId, version },
      {
        $set: { active: false },
        $inc: { version: 1 }
      },
      { new: true, session }
    );

    if (!venue) {
      throw httpError(
        "The venue changed. Reload it before trying again.",
        409,
        "STALE_VERSION"
      );
    }

    return venue;
  });
}

export async function scheduleEvent({
  eventId,
  organizerId,
  venueId,
  startsAt,
  endsAt,
  expectedVersion = 0,
  expectedVenueVersion,
  idempotencyKey
}) {
  return allocateEvent({
    operation: "schedule",
    eventId,
    organizerId,
    venueId,
    startsAt,
    endsAt,
    expectedVersion,
    expectedVenueVersion,
    idempotencyKey
  });
}

export async function moveEvent({
  eventId,
  organizerId,
  venueId,
  startsAt,
  endsAt,
  expectedVersion,
  expectedVenueVersion,
  idempotencyKey
}) {
  return allocateEvent({
    operation: "move",
    eventId,
    organizerId,
    venueId,
    startsAt,
    endsAt,
    expectedVersion,
    expectedVenueVersion,
    idempotencyKey
  });
}

export async function getProgram() {
  const festival = await Festival.findOne({ profileId: "P27" }).lean();
  if (!festival) {
    throw httpError("Festival has not been configured.", 503, "FESTIVAL_NOT_CONFIGURED");
  }

  const firstDay = new Date(festival.firstFestivalDate);
  const endDate = new Date(firstDay.getTime() + 3 * 24 * 60 * 60 * 1000);

  const events = await Event.find({
    publicationStatus: "Published"
  }).select("code title description format capacity organizerId cancelledAt cancellationReason").sort({ publishedAt: 1, _id: 1 }).lean();
  const activeEvents = events.filter(event => !event.cancelledAt);
  const cancellations = events.filter(event => event.cancelledAt).map(event => ({
    eventId: String(event._id), code: event.code, title: event.title,
    cancelledAt: event.cancelledAt, reason: event.cancellationReason
  }));

  const sessions = await Session.find({
    startsAt: { $gte: firstDay, $lt: endDate }
  }).sort({ startsAt: 1, endsAt: 1 }).populate({
    path: "venueId",
    select: "name location capacity"
  }).lean();

  const eventById = new Map(activeEvents.map((event) => [String(event._id), event]));
  const scheduledEventIds = new Set();
  const days = [0, 1, 2].map((offset) => {
    const date = new Date(firstDay.getTime() + offset * 24 * 60 * 60 * 1000);
    return {
      day: offset + 1,
      date: date.toISOString().slice(0, 10),
      sessions: []
    };
  });

  for (const item of sessions) {
    const event = eventById.get(String(item.eventId));
    if (!event) continue;

    const dayIndex = Math.floor(
      (new Date(item.startsAt).getTime() - firstDay.getTime()) / (24 * 60 * 60 * 1000)
    );

    if (dayIndex < 0 || dayIndex > 2) continue;

    scheduledEventIds.add(String(event._id));

    days[dayIndex].sessions.push({
      id: String(item._id),
      eventId: String(event._id),
      code: event.code,
      title: event.title,
      description: event.description,
      format: event.format,
      startsAt: item.startsAt,
      endsAt: item.endsAt,
      venue: item.venueId
        ? {
            id: String(item.venueId._id),
            name: item.venueId.name,
            location: item.venueId.location,
            capacity: item.venueId.capacity
          }
        : null
    });
  }

  const unscheduled = activeEvents
    .filter((event) => !scheduledEventIds.has(String(event._id)))
    .map((event) => ({
      id: String(event._id),
      code: event.code,
      title: event.title,
      description: event.description,
      format: event.format,
      status: "Unscheduled"
    }));

  return {
    festival: {
      title: festival.title,
      firstFestivalDate: firstDay,
      timezone: festival.timezone
    },
    days,
    unscheduled,
    cancellations
  };
}
