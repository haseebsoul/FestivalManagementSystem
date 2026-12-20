import mongoose from "mongoose";
import { submitJudgeEvaluation } from "./evaluationService.js";
import User from "../../models/User.js";
import Event from "../../models/Event.js";
import Session from "../../models/Session.js";
import Attendance from "../../models/Attendance.js";
import JudgeAssignment from "../../models/JudgeAssignment.js";
import EvaluationVersion from "../../models/EvaluationVersion.js";
import {
  withTransaction,
  touchFestivalScheduleWrites,
  touchEventWrites,
  touchJudgeAssignmentWrites
} from "../task2/transactionService.js";
import { getFestivalNow } from "../task2/clockProcessor.js";
import { runIdempotent } from "./idempotencyService.js";

function httpError(message, statusCode = 400, code = "INVALID_INPUT", details = null) {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.code = code;
  if (details) error.details = details;
  return error;
}
function requireId(value, label) {
  if (!mongoose.isValidObjectId(value)) throw httpError("Invalid " + label + ".", 400, "INVALID_INPUT");
}
async function assertNoJudgeOverlap(judgeId, targetSession, excludedEventId, session) {
  const conflicts = await Session.find({
    eventId: { $ne: excludedEventId },
    startsAt: { $lt: targetSession.endsAt },
    endsAt: { $gt: targetSession.startsAt }
  }).select("eventId startsAt endsAt").session(session).lean();
  for (const conflict of conflicts) {
    if (await JudgeAssignment.exists({ eventId: conflict.eventId, judgeId, status: "active" }).session(session)) {
      throw httpError("This judge is already assigned to an overlapping session.", 409, "JUDGE_TIME_CONFLICT", {
        judgeId: String(judgeId), startsAt: conflict.startsAt, endsAt: conflict.endsAt
      });
    }
  }
}

export async function assignJudges({ eventId, judgeIds, adminId, idempotencyKey }) {
  requireId(eventId, "event identifier");
  requireId(adminId, "administrator identifier");
  if (!Array.isArray(judgeIds) || judgeIds.length !== 3
    || new Set(judgeIds.map(String)).size !== 3
    || judgeIds.some(id => !mongoose.isValidObjectId(id))) {
    throw httpError("Exactly three distinct judge IDs are required.", 422);
  }
  const ids = judgeIds.map(String).sort();

  return withTransaction(async session => runIdempotent({
    session,
    operationType: "judges.assign",
    scope: "event:" + String(eventId),
    actorId: adminId,
    clientKey: idempotencyKey,
    request: { eventId: String(eventId), judgeIds: ids },
    execute: async () => {
      await touchFestivalScheduleWrites(session);
      await touchEventWrites(eventId, session);
      const event = await Event.findOne({ _id: eventId, publicationStatus: "Published", cancelledAt: null }).session(session);
      if (!event || event.format !== "Competition") throw httpError("A published, non-cancelled Competition is required.", 404, "NOT_FOUND");
      const scheduled = await Session.findOne({ eventId }).session(session);
      if (!scheduled) throw httpError("The Competition must be scheduled before judges are assigned.", 409, "SESSION_NOT_FOUND");
      if (await JudgeAssignment.exists({ eventId, status: "active", lockedAt: { $ne: null } }).session(session)
        || await EvaluationVersion.exists({ eventId, status: "submitted" }).session(session)) {
        throw httpError("Judge assignments are locked after the first submitted evaluation.", 409, "JUDGE_ASSIGNMENTS_LOCKED");
      }

      if (event.attendanceOpenedAt || await Attendance.exists({ eventId }).session(session)) {
        throw httpError("Judges cannot be assigned after attendance opens.", 409, "ATTENDANCE_LOCKED");
      }
      const judges = await User.find({ _id: { $in: ids }, role: "judge" }).select("_id").session(session).lean();
      if (judges.length !== 3) throw httpError("All three assignees must be registered judge accounts.", 422);
      const current = await JudgeAssignment.find({ eventId, status: "active" }).session(session);
      const lockIds = [...ids, ...current.map(item => String(item.judgeId))];
      await touchJudgeAssignmentWrites(lockIds, session);
      const clock = await getFestivalNow(session);

      for (const item of current) {
        const released = await JudgeAssignment.findOneAndUpdate(
          { _id: item._id, status: "active", version: item.version },
          {
            $set: { status: "released", releasedAt: clock, releaseReason: "Replaced before the first evaluation was submitted." },
            $inc: { version: 1 }
          },
          { returnDocument: "after", session, runValidators: true }
        );
        if (!released) throw httpError("Judge assignments changed during reassignment.", 409, "STALE_VERSION");
      }

      for (const judgeId of ids) {
        await assertNoJudgeOverlap(judgeId, scheduled, eventId, session);
        await JudgeAssignment.create([{
          eventId, sessionId: scheduled._id, judgeId, assignedBy: adminId,
          status: "active", assignedAt: clock, version: 0
        }], { session });
      }
      return { eventId: String(eventId), assignments: await JudgeAssignment.find({ eventId, status: "active" }).session(session).lean() };
    }
  }));
}

export async function getJudgeWorkspace(judgeId) {
  requireId(judgeId, "judge identifier");
  const assignments = await JudgeAssignment.find({ judgeId, status: "active" }).sort({ assignedAt: 1 }).lean();
  const workspace = [];
  for (const assignment of assignments) {
    const event = await Event.findById(assignment.eventId).select("code title format cancelledAt").lean();
    const session = await Session.findById(assignment.sessionId).populate({ path: "venueId", select: "name location" }).lean();
    if (!event || event.cancelledAt || !session) continue;
    const eligible = await Attendance.find({ eventId: event._id, status: "finalized", qualified: true }).sort({ lockedAt: 1, entryId: 1 }).lean();
    const entries = [];
    for (const attendance of eligible) {
      const own = await EvaluationVersion.findOne({ entryId: attendance.entryId, judgeId }).sort({ version: -1 }).lean();
      entries.push({
        entryId: String(attendance.entryId), roster: attendance.rosterSnapshot,
        attendance: { presentCount: attendance.presentCount, requiredPresentCount: attendance.requiredPresentCount },
        myEvaluation: own ? { id: String(own._id), version: own.version, status: own.status, submittedAt: own.submittedAt } : null
      });
    }
    workspace.push({
      assignmentId: String(assignment._id),
      event: { id: String(event._id), code: event.code, title: event.title, format: event.format },
      session: { id: String(session._id), startsAt: session.startsAt, endsAt: session.endsAt, venue: session.venueId },
      entries
    });
  }
  return workspace;
}

export async function getAssignedEventEntries({ eventId, judgeId }) {
  requireId(eventId, "event identifier");
  requireId(judgeId, "judge identifier");
  if (!await JudgeAssignment.exists({ eventId, judgeId, status: "active" })) throw httpError("You are not assigned to this Competition.", 403, "FORBIDDEN");
  const attendances = await Attendance.find({ eventId, status: "finalized", qualified: true }).sort({ lockedAt: 1, entryId: 1 }).lean();
  const result = [];
  for (const attendance of attendances) {
    const own = await EvaluationVersion.findOne({ entryId: attendance.entryId, judgeId }).sort({ version: -1 }).lean();
    result.push({
      entryId: String(attendance.entryId), roster: attendance.rosterSnapshot,
      presentCount: attendance.presentCount, requiredPresentCount: attendance.requiredPresentCount,
      myEvaluation: own ? { id: String(own._id), version: own.version, status: own.status, submittedAt: own.submittedAt } : null
    });
  }
  return result;
}

export async function submitEvaluation({ entryId, judgeId, scores, expectedRevision, idempotencyKey }) {
  return submitJudgeEvaluation({ entryId, judgeId, scores, expectedRevision, idempotencyKey });
}