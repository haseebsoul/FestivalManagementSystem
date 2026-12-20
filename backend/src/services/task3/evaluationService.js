import mongoose from "mongoose";
import { createHash } from "node:crypto";
import Event from "../../models/Event.js";
import Entry from "../../models/Entry.js";
import Attendance from "../../models/Attendance.js";
import Session from "../../models/Session.js";
import JudgeAssignment from "../../models/JudgeAssignment.js";
import EvaluationVersion from "../../models/EvaluationVersion.js";
import PublicationVersion from "../../models/PublicationVersion.js";
import { withTransaction, touchEventWrites, touchJudgeAssignmentWrites } from "../task2/transactionService.js";
import { getFestivalNow } from "../task2/clockProcessor.js";
import { runIdempotent } from "./idempotencyService.js";

const CRITERIA = ["design", "execution", "impact"];
function httpError(message, statusCode = 400, code = "INVALID_INPUT") {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.code = code;
  return error;
}
function requireId(value, label) {
  if (!mongoose.isValidObjectId(value)) throw httpError("Invalid " + label + ".", 400, "INVALID_INPUT");
}
function normalizeScores(input, { allowIncomplete = false } = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw httpError("Scores must be an object.", 422, "INVALID_INPUT");
  const plainInput = typeof input?.toObject === "function" ? input.toObject() : input;
  const scores = {};
  for (const key of Object.keys(plainInput)) {
    if (!CRITERIA.includes(key)) throw httpError("Only design, execution and impact scores are accepted.", 422, "INVALID_INPUT");
  }
  for (const criterion of CRITERIA) {
    const value = plainInput[criterion];
    if (value === undefined || value === null || value === "") {
      if (!allowIncomplete) throw httpError("All three criteria are required before submission.", 422, "INCOMPLETE_EVALUATION");
      continue;
    }
    if (!Number.isInteger(value) || value < 0 || value > 100) {
      throw httpError("Each criterion must be a whole number from 0 through 100.", 422, "INVALID_SCORE");
    }
    scores[criterion] = value;
  }
  return scores;
}
async function assertAssigned({ entryId, judgeId, session, requireFinalized = false }) {
  const attendance = await Attendance.findOne({ entryId }).session(session);
  if (!attendance) throw httpError("Attendance record not found for this entry.", 404, "NOT_FOUND");
  const assignment = await JudgeAssignment.findOne({
    eventId: attendance.eventId, judgeId, status: "active", sessionId: attendance.sessionId
  }).session(session);
  if (!assignment) throw httpError("You are not assigned to this event and session.", 403, "FORBIDDEN");
  const event = await Event.findById(attendance.eventId).session(session);
  if (!event || event.publicationStatus !== "Published" || event.cancelledAt || event.format !== "Competition") throw httpError("This Competition is not available for evaluation.", 409, "ENTRY_NOT_ELIGIBLE");
  if (await PublicationVersion.exists({ eventId: attendance.eventId }).session(session)) {
    throw httpError("Results have already been published for this Competition.", 409, "RESULTS_ALREADY_PUBLISHED");
  }
  if (requireFinalized && (!attendance.finalizedAt || attendance.status !== "finalized" || attendance.qualified !== true)) {
    throw httpError("Submission requires finalized attendance and a qualified team.", 409, "ATTENDANCE_NOT_FINALIZED");
  }
  return { attendance, event, assignment };
}
async function nextVersion(entryId, judgeId, session) {
  const latest = await EvaluationVersion.findOne({ entryId, judgeId }).sort({ version: -1 }).select("version").session(session).lean();
  return (latest?.version || 0) + 1;
}

export async function getJudgeEvaluationQueue(judgeId) {
  requireId(judgeId, "judge identifier");
  const assignments = await JudgeAssignment.find({ judgeId, status: "active" }).sort({ assignedAt: 1 }).lean();
  const queue = [];
  for (const assignment of assignments) {
    const event = await Event.findOne({ _id: assignment.eventId, cancelledAt: null }).select("code title format").lean();
    if (!event || event.format !== "Competition") continue;
    const session = await Session.findById(assignment.sessionId).populate({ path: "venueId", select: "name location" }).lean();
    if (!session) continue;
    const attendances = await Attendance.find({ eventId: event._id, status: "finalized", finalizedAt: { $ne: null }, qualified: true }).sort({ lockedAt: 1, entryId: 1 }).lean();
    const entries = [];
    for (const attendance of attendances) {
      const entry = await Entry.findById(attendance.entryId).select("sequence originalCaptainId").lean();
      const [submitted, draft] = await Promise.all([
        EvaluationVersion.findOne({ entryId: attendance.entryId, judgeId, status: "submitted" }).sort({ version: -1 }).lean(),
        EvaluationVersion.findOne({ entryId: attendance.entryId, judgeId, status: "draft" }).lean()
      ]);
      entries.push({
        entryId: String(attendance.entryId),
        sequence: entry?.sequence ?? null,
        roster: attendance.rosterSnapshot,
        attendance: { presentCount: attendance.presentCount, requiredPresentCount: attendance.requiredPresentCount },
        submitted: submitted ? { version: submitted.version, submittedAt: submitted.submittedAt, scores: submitted.scores } : null,
        draft: draft ? { version: draft.version, revision: draft.revision, scores: draft.scores } : null
      });
    }
    queue.push({
      assignmentId: String(assignment._id),
      event: { id: String(event._id), code: event.code, title: event.title },
      session: { id: String(session._id), startsAt: session.startsAt, endsAt: session.endsAt, venue: session.venueId },
      entries
    });
  }
  return queue;
}

export async function saveEvaluationDraft({ entryId, judgeId, scores, expectedRevision, idempotencyKey }) {
  requireId(entryId, "entry identifier");
  requireId(judgeId, "judge identifier");
  const normalized = normalizeScores(scores, { allowIncomplete: true });
  if (expectedRevision !== undefined && (!Number.isInteger(expectedRevision) || expectedRevision < 0)) {
    throw httpError("A valid draft revision is required.", 422, "INVALID_INPUT");
  }
  return withTransaction(async session => runIdempotent({
    session,
    operationType: "evaluations.draft.save",
    scope: "entry:" + String(entryId),
    actorId: judgeId,
    clientKey: idempotencyKey,
    request: { entryId: String(entryId), scores: normalized, expectedRevision: expectedRevision ?? null },
    execute: async () => {
      const initialAttendance = await Attendance.findOne({ entryId }).select("eventId").session(session);
      if (!initialAttendance) throw httpError("Attendance record not found for this entry.", 404, "NOT_FOUND");
      await touchEventWrites(initialAttendance.eventId, session);
      const { attendance } = await assertAssigned({ entryId, judgeId, session, requireFinalized: true });
      let draft = await EvaluationVersion.findOne({ entryId, judgeId, status: "draft" }).session(session);
      if (draft) {
        if (expectedRevision === undefined || draft.revision !== expectedRevision) {
          throw httpError("The draft changed. Reload before saving again.", 409, "STALE_VERSION");
        }
        draft.scores = normalized;
        draft.revision += 1;
        await draft.save({ session });
      } else {
        if (expectedRevision !== undefined && expectedRevision !== 0) throw httpError("The draft no longer exists.", 409, "STALE_VERSION");
        draft = new EvaluationVersion({
          eventId: attendance.eventId,
          sessionId: attendance.sessionId,
          entryId,
          judgeId,
          version: await nextVersion(entryId, judgeId, session),
          revision: 0,
          status: "draft",
          scores: normalized
        });
        await draft.save({ session });
      }
      return { draft: draft.toObject() };
    }
  }));
}

export async function submitJudgeEvaluation({ entryId, judgeId, scores, expectedRevision, idempotencyKey }) {
  requireId(entryId, "entry identifier");
  requireId(judgeId, "judge identifier");
  const normalized = scores === undefined ? null : normalizeScores(scores);
  if (expectedRevision !== undefined && (!Number.isInteger(expectedRevision) || expectedRevision < 0)) {
    throw httpError("A valid draft revision is required.", 422, "INVALID_INPUT");
  }
  return withTransaction(async session => runIdempotent({
    session,
    operationType: "evaluations.submit",
    scope: "entry:" + String(entryId),
    actorId: judgeId,
    clientKey: idempotencyKey,
    request: { entryId: String(entryId), scores: normalized, expectedRevision: expectedRevision ?? null },
    execute: async () => {
      const initialAttendance = await Attendance.findOne({ entryId }).select("eventId").session(session);
      if (!initialAttendance) throw httpError("Attendance record not found for this entry.", 404, "NOT_FOUND");
      await touchEventWrites(initialAttendance.eventId, session);
      await touchJudgeAssignmentWrites([judgeId], session);
      const { attendance } = await assertAssigned({ entryId, judgeId, session, requireFinalized: true });
      let draft = await EvaluationVersion.findOne({ entryId, judgeId, status: "draft" }).session(session);
      const hadDraft = Boolean(draft);
      if (!draft && normalized) {
        draft = new EvaluationVersion({
          eventId: attendance.eventId, sessionId: attendance.sessionId, entryId, judgeId,
          version: await nextVersion(entryId, judgeId, session), revision: 0, status: "draft", scores: normalized
        });
      }
      if (!draft) throw httpError("Save a complete draft before submitting.", 422, "INCOMPLETE_EVALUATION");
      if (normalized && hadDraft && expectedRevision === undefined) {
        throw httpError("A valid draft revision is required when submitting scores over an existing draft.", 422, "INVALID_INPUT");
      }
      if (expectedRevision !== undefined && draft.revision !== expectedRevision) {
        throw httpError("The draft changed. Reload before submitting again.", 409, "STALE_VERSION");
      }
      const finalScores = normalized || normalizeScores(draft.scores);
      draft.scores = finalScores;
      const clock = await getFestivalNow(session);
      draft.status = "submitted";
      draft.submittedAt = clock;
      draft.submissionHash = createHash("sha256").update(JSON.stringify(finalScores)).digest("hex");
      await draft.save({ session });
      await JudgeAssignment.updateMany(
        { eventId: attendance.eventId, status: "active", lockedAt: null },
        { $set: { lockedAt: clock }, $inc: { version: 1 } },
        { session }
      );
      return { evaluation: draft.toObject(), assignmentsLockedAt: clock };
    }
  }));
}
