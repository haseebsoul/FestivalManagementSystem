import mongoose from "mongoose";
import User from "../../models/User.js";
import Event from "../../models/Event.js";
import Festival from "../../models/Festival.js";

function httpError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

/**
 * Runs a Task 2 business operation in a MongoDB transaction.
 * The driver's withTransaction implementation retries transient transaction
 * errors and unknown commit results. Callbacks must keep external side effects
 * (email, logging with irreversible effects) outside this function.
 */
export async function withTransaction(operation, options = {}) {
  if (typeof operation !== "function") {
    throw new TypeError("A transaction operation callback is required.");
  }

  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(
      () => operation(session),
      {
        readConcern: { level: "snapshot" },
        writeConcern: { w: "majority" },
        readPreference: "primary",
        maxCommitTimeMS: 10000,
        ...options
      }
    );
  } finally {
    await session.endSession();
  }
}

/**
 * Serializes allowance and membership decisions for the same participant.
 * Sorting IDs gives concurrent multi-member operations a deterministic lock
 * order and avoids avoidable lock-order inversions.
 */
/**
 * Serializes scheduling, confirmed-entry creation and waiting-list promotion
 * across the festival. All three operations must acquire this write point
 * inside their transaction before checking participant schedule conflicts.
 */
export async function touchFestivalScheduleWrites(session) {
  if (!session) throw new TypeError("A MongoDB session is required.");

  const result = await Festival.updateOne(
    { profileId: "P27" },
    { $inc: { task3ScheduleRevision: 1 } },
    { session }
  );

  if (result.matchedCount !== 1) {
    throw httpError("Festival has not been configured.", 503);
  }
}

/**
 * Serializes allowance and membership decisions for the same participant.
 */
export async function touchParticipantWrites(participantIds, session) {
  if (!session) throw new TypeError("A MongoDB session is required.");
  const ids = [...new Set((participantIds || []).map(String))].sort();

  for (const id of ids) {
    const result = await User.updateOne(
      { _id: id, role: "participant" },
      { $inc: { task2ParticipationRevision: 1, task2MembershipRevision: 1 } },
      { session }
    );

    if (result.matchedCount !== 1) {
      throw httpError("A registered participant in this operation was not found.", 404);
    }
  }

  return ids;
}

/**
 * Serializes capacity and queue changes for one event. This write is required
 * even when the event's visible capacity or registrationCount is unchanged.
 */
export async function touchEventWrites(eventId, session) {
  if (!session) throw new TypeError("A MongoDB session is required.");
  const event = await Event.findOneAndUpdate(
    { _id: eventId },
    { $inc: { task2Revision: 1 } },
    { returnDocument: "after", session }
  );

  if (!event) throw httpError("Event not found.", 404);
  return event;
}

/**
 * Allocates a strictly increasing sequence number within an event. Because
 * this is a write inside the caller's transaction, concurrent claims cannot
 * receive the same event sequence.
 */
/**
 * Serializes judge assignment decisions across events. Callers must acquire
 * these per-judge write points in sorted order inside their transaction.
 */
export async function touchJudgeAssignmentWrites(judgeIds, session) {
  if (!session) throw new TypeError("A MongoDB session is required.");
  const ids = [...new Set((judgeIds || []).map(String))].sort();

  for (const id of ids) {
    const result = await User.updateOne(
      { _id: id, role: "judge" },
      { $inc: { task3JudgeAssignmentRevision: 1 } },
      { session }
    );
    if (result.matchedCount !== 1) {
      throw httpError("A registered judge in this operation was not found.", 404);
    }
  }
  return ids;
}
export async function allocateEventSequence(eventId, session) {
  if (!session) throw new TypeError("A MongoDB session is required.");
  const event = await Event.findOneAndUpdate(
    { _id: eventId },
    { $inc: { task2EntrySequence: 1, task2Revision: 1 } },
    { returnDocument: "after", session, projection: { task2EntrySequence: 1 } }
  );

  if (!event) throw httpError("Event not found.", 404);
  return event.task2EntrySequence;
}

export function isDuplicateKeyError(error) {
  return error?.code === 11000 || error?.code === 11001;
}

export function toConflictError(error, fallbackMessage = "The request conflicts with current festival state.") {
  if (isDuplicateKeyError(error)) {
    return httpError(fallbackMessage, 409);
  }
  return error;
}
