import mongoose from "mongoose";
import Event from "../../models/Event.js";
import Entry from "../../models/Entry.js";
import Attendance from "../../models/Attendance.js";
import JudgeAssignment from "../../models/JudgeAssignment.js";
import EvaluationVersion from "../../models/EvaluationVersion.js";
import PublicationVersion from "../../models/PublicationVersion.js";
import { touchEventWrites, withTransaction } from "../task2/transactionService.js";
import { getFestivalNow } from "../task2/clockProcessor.js";
import { createTask2Notice } from "../task2/notificationService.js";
import { runIdempotent } from "./idempotencyService.js";
import { appendAuditLog } from "./auditService.js";

const CRITERIA = ["design", "execution", "impact"];
function httpError(message, statusCode = 400, code = "INVALID_INPUT") {
  const error = new Error(message); error.statusCode = statusCode; error.code = code; return error;
}
function requireId(value, label) {
  if (!mongoose.isValidObjectId(value)) throw httpError("Invalid " + label + ".", 400, "INVALID_INPUT");
}
export function roundDisplayScore(value) {
  return Math.floor(value * 100 + 0.5) / 100;
}
function average(values) { return values.reduce((sum, value) => sum + value, 0) / values.length; }
function compareRanked(a, b) {
  // Exact integer comparison: weightedTotal = weightedNumerator / 300 and
  // designAverage = designSum / 3, so ties never depend on float rounding.
  return b.weightedNumerator - a.weightedNumerator || b.designSum - a.designSum || a.sequence - b.sequence;
}
function buildResults({ attendances, entries, assignments, evaluations }) {
  const entryById = new Map(entries.map(entry => [String(entry._id), entry]));
  const latest = new Map();
  for (const evaluation of evaluations) {
    const key = String(evaluation.entryId) + ":" + String(evaluation.judgeId);
    const previous = latest.get(key);
    if (!previous || evaluation.version > previous.version) latest.set(key, evaluation);
  }
  const judgeIds = assignments.map(item => String(item.judgeId));
  const qualified = [];
  const excluded = [];
  for (const attendance of attendances) {
    const entry = entryById.get(String(attendance.entryId));
    if (!entry) throw httpError("An attendance record has no matching entry.", 409, "ENTRY_NOT_FOUND");
    if (attendance.qualified !== true) {
      excluded.push({
        entryId: entry._id, teamId: entry.teamId, eventCode: entry.eventCode,
        roster: attendance.rosterSnapshot, qualified: false,
        exclusionReason: attendance.qualificationReason || "The team did not meet the attendance qualification rule.",
        sequence: entry.sequence
      });
      continue;
    }
    const current = judgeIds.map(judgeId => latest.get(String(entry._id) + ":" + judgeId)).filter(Boolean);
    if (current.length !== 3) throw httpError("Every qualified team needs three current submitted judge evaluations.", 409, "MISSING_EVALUATIONS");
    const designSum = current.reduce((sum, item) => sum + item.scores.design, 0);
    const executionSum = current.reduce((sum, item) => sum + item.scores.execution, 0);
    const impactSum = current.reduce((sum, item) => sum + item.scores.impact, 0);
    const designAverage = designSum / 3;
    const executionAverage = executionSum / 3;
    const impactAverage = impactSum / 3;
    const weightedNumerator = 45 * designSum + 35 * executionSum + 20 * impactSum;
    const weightedTotal = weightedNumerator / 300;
    qualified.push({
      entryId: entry._id, teamId: entry.teamId, eventCode: entry.eventCode,
      roster: attendance.rosterSnapshot, qualified: true, exclusionReason: null,
      sequence: entry.sequence, designAverage, executionAverage, impactAverage, weightedTotal, designSum, weightedNumerator
    });
  }
  if (!qualified.length) throw httpError("At least one Competition team must qualify before results can be published.", 409, "NO_QUALIFIED_TEAMS");
  qualified.sort(compareRanked);
  // Consecutive ranks from 1 with no duplicate rank numbers; exact ties are
  // ordered by earlier entry submission (see compareRanked).
  const ranked = qualified.map((item, index) => {
    const rank = index + 1;
    return {
      ...item, rank,
      displayedDesign: roundDisplayScore(item.designAverage),
      displayedExecution: roundDisplayScore(item.executionAverage),
      displayedImpact: roundDisplayScore(item.impactAverage),
      displayedTotal: roundDisplayScore(item.weightedTotal)
    };
  });
  excluded.sort((a, b) => a.sequence - b.sequence);
  return [...ranked, ...excluded].map(({ sequence, designSum, weightedNumerator, ...item }) => ({ ...item, submissionSequence: sequence }));
}
async function getPublicationInput(eventId, session) {
  const event = await Event.findById(eventId).session(session);
  if (!event || event.publicationStatus !== "Published" || event.cancelledAt) throw httpError("Published, non-cancelled event not found.", 404, "NOT_FOUND");
  if (event.format !== "Competition") throw httpError("Only Competition events can publish ranked results.", 409, "INVALID_EVENT_FORMAT");
  const attendances = await Attendance.find({ eventId, status: "finalized", finalizedAt: { $ne: null } }).sort({ lockedAt: 1, entryId: 1 }).session(session).lean();
  const assignments = await JudgeAssignment.find({ eventId, status: "active" }).sort({ assignedAt: 1, judgeId: 1 }).session(session).lean();
  if (assignments.length !== 3) throw httpError("Exactly three active judges must be assigned before publication.", 409, "JUDGE_ASSIGNMENT_INCOMPLETE");
  const entries = await Entry.find({ eventId }).sort({ sequence: 1 }).session(session).lean();
  const finalizedEntryIds = new Set(attendances.map(item => String(item.entryId)));
  const unfinalized = entries.filter(entry => entry.status === "confirmed" && entry.active && !finalizedEntryIds.has(String(entry._id)));
  if (unfinalized.length) {
    throw httpError("Attendance must be finalized for every confirmed team before results can be published.", 409, "ATTENDANCE_NOT_FINALIZED");
  }
  const evaluations = await EvaluationVersion.find({ eventId, status: "submitted", judgeId: { $in: assignments.map(item => item.judgeId) } }).sort({ version: -1 }).session(session).lean();
  return { event, attendances, assignments, entries, evaluations };
}
async function buildPublicationPreview(eventId, session) {
  const input = await getPublicationInput(eventId, session);
  const results = buildResults(input);
  return { event: input.event, results };
}
function assertOwner(event, actor) {
  if (actor?.role !== "organizer" || String(event.organizerId) !== String(actor._id)) {
    throw httpError("Only the event's owning organizer may publish results.", 403, "FORBIDDEN");
  }
}
export async function getOrganizerPublicationPreview({ eventId, actor }) {
  requireId(eventId, "event identifier");
  const event = await Event.findById(eventId).lean();
  if (!event || event.publicationStatus !== "Published" || event.cancelledAt) throw httpError("Published, non-cancelled event not found.", 404, "NOT_FOUND");
  assertOwner(event, actor);
  const prior = await PublicationVersion.findOne({ eventId }).sort({ version: -1 }).lean();
  if (prior) {
    return {
      event: { id: String(event._id), code: event.code, title: event.title },
      ready: true,
      results: prior.results,
      latestPublication: { version: prior.version, publishedAt: prior.publishedAt }
    };
  }
  try {
    const { results } = await buildPublicationPreview(eventId, null);
    // Privacy: unpublished scores are visible only to their author judge.
    // The organizer preview reports readiness and counts, never scores.
    return {
      event: { id: String(event._id), code: event.code, title: event.title },
      ready: true,
      results: [],
      qualifiedCount: results.filter(item => item.qualified).length,
      excludedCount: results.filter(item => !item.qualified).length,
      latestPublication: null
    };
  } catch (error) {
    if (!["MISSING_EVALUATIONS", "NO_QUALIFIED_TEAMS", "JUDGE_ASSIGNMENT_INCOMPLETE", "ATTENDANCE_NOT_FINALIZED"].includes(error.code)) throw error;
    return { event: { id: String(event._id), code: event.code, title: event.title }, ready: false, blockingCode: error.code, message: error.message, results: [], latestPublication: prior ? { version: prior.version, publishedAt: prior.publishedAt } : null };
  }
}
export async function publishEventResults({ eventId, actor, idempotencyKey }) {
  requireId(eventId, "event identifier");
  return withTransaction(async session => runIdempotent({
    session, operationType: "results.publish", scope: "event:" + String(eventId),
    actorId: actor._id, clientKey: idempotencyKey, request: { eventId: String(eventId) },
    execute: async () => {
      await touchEventWrites(eventId, session);
      const event = await Event.findById(eventId).session(session);
      if (!event) throw httpError("Event not found.", 404, "NOT_FOUND");
      assertOwner(event, actor);
      if (await PublicationVersion.exists({ eventId }).session(session)) throw httpError("Initial results have already been published.", 409, "RESULTS_ALREADY_PUBLISHED");
      const { results } = await buildPublicationPreview(eventId, session);
      const publishedAt = await getFestivalNow(session);
      const [publication] = await PublicationVersion.create([{
        eventId, version: 1, reason: "initial", publishedAt, publishedBy: actor._id, results
      }], { session });
      await appendAuditLog({
        actorType: "user", actorId: actor._id, action: "results.published",
        resourceType: "PublicationVersion", resourceId: publication._id,
        after: { eventId: String(eventId), version: publication.version, reason: publication.reason },
        metadata: { eventId: String(eventId), publicationId: String(publication._id) }, session
      });
      for (const result of results) {
        if (!result.qualified) continue;
        const entry = await Entry.findById(result.entryId).select("memberIds teamId").session(session).lean();
        for (const recipientId of entry?.memberIds || []) {
          await createTask2Notice({
            recipientId, eventId, eventCode: event.code, entryId: result.entryId,
            teamId: entry.teamId, changeId: String(publication._id),
            action: "results-published", title: "Competition results published",
            message: "Ranked results for " + event.title + " are now available.", session
          });
        }
      }
      return { publication: publication.toObject() };
    }
  }));
}
export async function getPublicResults(eventCode, requestedVersion = null) {
  const event = await Event.findOne({ code: String(eventCode || "").trim().toUpperCase(), publicationStatus: "Published" }).select("code title format cancelledAt").lean();
  if (!event || event.cancelledAt) throw httpError("Published results not found.", 404, "NOT_FOUND");
  const versions = await PublicationVersion.find({ eventId: event._id })
    .select("version reason publishedAt").sort({ version: 1 }).lean();
  if (!versions.length) throw httpError("Results have not been published for this event.", 404, "RESULTS_NOT_PUBLISHED");
  let version = versions[versions.length - 1].version;
  if (requestedVersion !== null && requestedVersion !== undefined && requestedVersion !== "") {
    version = Number(requestedVersion);
    if (!Number.isInteger(version) || version < 1) throw httpError("A valid publication version is required.", 422, "INVALID_INPUT");
  }
  const publication = await PublicationVersion.findOne({ eventId: event._id, version }).lean();
  if (!publication) throw httpError("That publication version does not exist.", 404, "NOT_FOUND");
  return {
    event: { id: String(event._id), code: event.code, title: event.title, format: event.format },
    publication: { version: publication.version, reason: publication.reason, publishedAt: publication.publishedAt },
    availableVersions: versions.map(item => ({ version: item.version, reason: item.reason, publishedAt: item.publishedAt })),
    results: publication.results
  };
}
