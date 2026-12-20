import mongoose from "mongoose";
import Appeal from "../../models/Appeal.js";
import Event from "../../models/Event.js";
import Entry from "../../models/Entry.js";
import User from "../../models/User.js";
import PublicationVersion from "../../models/PublicationVersion.js";
import { touchEventWrites, withTransaction } from "../task2/transactionService.js";
import { getFestivalNow } from "../task2/clockProcessor.js";
import { createTask2Notice } from "../task2/notificationService.js";
import { runIdempotent } from "./idempotencyService.js";
import { appendAuditLog } from "./auditService.js";
import { roundDisplayScore } from "./publicationService.js";

const CRITERIA = ["design", "execution", "impact"];
const WINDOW_MS = 24 * 60 * 60 * 1000;
function httpError(message, statusCode = 400, code = "INVALID_INPUT") {
  const error = new Error(message); error.statusCode = statusCode; error.code = code; return error;
}
function requireId(value, label) {
  if (!mongoose.isValidObjectId(value)) throw httpError("Invalid " + label + ".", 400, "INVALID_INPUT");
}
function requireAdmin(actor) {
  if (actor?.role !== "admin") throw httpError("Only administrators may review appeals.", 403, "FORBIDDEN");
}
async function assertAdminId(adminId, session) {
  const admin = await User.findById(adminId).select("role").session(session).lean();
  if (!admin || admin.role !== "admin") throw httpError("Only administrators may review appeals.", 403, "FORBIDDEN");
}
function rankedResult(publication, entryId) {
  return publication.results.find(item => String(item.entryId) === String(entryId) && item.qualified && Number.isInteger(item.rank));
}
function cloneResult(item) {
  return { ...item, roster: (item.roster || []).map(member => ({ ...member })) };
}
function rerank(results) {
  const ranked = results.filter(item => item.qualified);
  const excluded = results.filter(item => !item.qualified);
  for (const item of ranked) {
    item.weightedTotal = 0.45 * item.designAverage + 0.35 * item.executionAverage + 0.20 * item.impactAverage;
    item.displayedDesign = roundDisplayScore(item.designAverage);
    item.displayedExecution = roundDisplayScore(item.executionAverage);
    item.displayedImpact = roundDisplayScore(item.impactAverage);
    item.displayedTotal = roundDisplayScore(item.weightedTotal);
  }
  // Averages are thirds (or a whole-number appeal replacement), so scaling
  // by 3 gives exact integers for tie comparison.
  const scaled = item => ({
    weighted: 45 * Math.round(item.designAverage * 3) + 35 * Math.round(item.executionAverage * 3) + 20 * Math.round(item.impactAverage * 3),
    design: Math.round(item.designAverage * 3)
  });
  ranked.sort((a, b) => scaled(b).weighted - scaled(a).weighted ||
    scaled(b).design - scaled(a).design ||
    (a.submissionSequence ?? Number.MAX_SAFE_INTEGER) - (b.submissionSequence ?? Number.MAX_SAFE_INTEGER));
  for (let index = 0; index < ranked.length; index += 1) {
    ranked[index].rank = index + 1;
  }
  excluded.sort((a, b) => (a.submissionSequence ?? 0) - (b.submissionSequence ?? 0));
  for (const item of excluded) item.rank = null;
  return [...ranked, ...excluded];
}

export async function createAppeal({ eventId, entryId, captainId, criterion, challengeReason, idempotencyKey }) {
  requireId(eventId, "event identifier"); requireId(entryId, "entry identifier"); requireId(captainId, "captain identifier");
  if (!CRITERIA.includes(criterion)) throw httpError("Appeal criterion must be design, execution or impact.", 422, "INVALID_INPUT");
  const reason = String(challengeReason || "").trim();
  if (!reason || reason.length > 2000) throw httpError("A non-empty appeal reason of at most 2,000 characters is required.", 422, "INVALID_INPUT");
  try {
    return await withTransaction(async session => runIdempotent({
      session, operationType: "appeals.create", scope: "event:" + String(eventId) + ":entry:" + String(entryId),
      actorId: captainId, clientKey: idempotencyKey,
      request: { eventId: String(eventId), entryId: String(entryId), criterion, challengeReason: reason },
      execute: async () => {
        const captain = await User.findById(captainId).select("role").session(session).lean();
        if (!captain || captain.role !== "participant") throw httpError("Only a registered participant captain may appeal.", 403, "FORBIDDEN");
        const event = await Event.findById(eventId).session(session);
        if (!event || event.publicationStatus !== "Published" || event.cancelledAt || event.format !== "Competition") {
          throw httpError("A published, non-cancelled Competition is required.", 404, "NOT_FOUND");
        }
        const entry = await Entry.findOne({ _id: entryId, eventId }).session(session);
        if (!entry) throw httpError("Entry not found for this Competition.", 404, "NOT_FOUND");
        if (String(entry.originalCaptainId) !== String(captainId)) throw httpError("Only the recorded captain may appeal this team result.", 403, "FORBIDDEN");
        const first = await PublicationVersion.findOne({ eventId }).sort({ version: 1 }).session(session).lean();
        const latest = await PublicationVersion.findOne({ eventId }).sort({ version: -1 }).session(session).lean();
        if (!first || !latest) throw httpError("Results have not been published.", 409, "RESULTS_NOT_PUBLISHED");
        if (!rankedResult(latest, entryId)) throw httpError("Only a ranked team may submit an appeal.", 409, "TEAM_NOT_RANKED");
        const clock = await getFestivalNow(session);
        const closesAt = new Date(first.publishedAt.getTime() + WINDOW_MS);
        if (clock < first.publishedAt) throw httpError("The appeal window has not opened.", 422, "APPEAL_WINDOW_NOT_OPEN");
        if (clock >= closesAt) throw httpError("The 24-hour appeal window has closed.", 422, "APPEAL_WINDOW_CLOSED");
        const [appeal] = await Appeal.create([{
          eventId, entryId, captainId, criterion, challengeReason: reason,
          firstPublicationAt: first.publishedAt, submittedAt: clock,
          publicationVersionAtSubmission: latest.version,
          reviewedPublicationVersion: latest.version, status: "pending"
        }], { session });
        await appendAuditLog({
          actorType: "user", actorId: captainId, action: "appeal.submitted",
          resourceType: "Appeal", resourceId: appeal._id,
          after: { eventId, entryId, criterion, status: "pending", publicationVersion: latest.version },
          metadata: { eventId: String(eventId), appealId: String(appeal._id) }, session
        });
        return { appeal: appeal.toObject(), appealWindowClosesAt: closesAt };
      }
    }));
  } catch (error) {
    if (error?.code === 11000 && (error.keyPattern?.eventId || error.keyValue?.eventId)) {
      throw httpError("This team has already submitted its one permitted appeal for this criterion in this Competition.", 409, "APPEAL_ALREADY_SUBMITTED");
    }
    throw error;
  }
}

export async function listAdminAppeals({ actor, status, eventId }) {
  requireAdmin(actor);
  const filter = {};
  if (status && status !== "all") {
    if (!["pending", "accepted", "rejected"].includes(status)) throw httpError("Invalid appeal status filter.", 422, "INVALID_INPUT");
    filter.status = status;
  }
  if (eventId) {
    requireId(eventId, "event identifier");
    filter.eventId = eventId;
  }
  return Appeal.find(filter).sort({ submittedAt: 1, _id: 1 })
    .populate({ path: "eventId", select: "code title" })
    .populate({ path: "entryId", select: "eventCode originalCaptainSnapshot sequence" })
    .populate({ path: "captainId", select: "name email" }).lean();
}

export async function refreshAppealReview({ appealId, adminId, idempotencyKey }) {
  requireId(appealId, "appeal identifier"); requireId(adminId, "administrator identifier");
  return withTransaction(async session => runIdempotent({
    session, operationType: "appeals.refresh", scope: "appeal:" + String(appealId),
    actorId: adminId, clientKey: idempotencyKey, request: { appealId: String(appealId) },
    execute: async () => {
      await assertAdminId(adminId, session);
      const appealRef = await Appeal.findById(appealId).select("eventId").session(session).lean();
      if (!appealRef) throw httpError("This appeal has already been ruled on or cannot be found.", 409, "APPEAL_ALREADY_DECIDED");
      await touchEventWrites(appealRef.eventId, session);
      const appeal = await Appeal.findOne({ _id: appealId, status: "pending" }).session(session);
      if (!appeal) throw httpError("Pending appeal not found.", 404, "NOT_FOUND");
      const latest = await PublicationVersion.findOne({ eventId: appeal.eventId }).sort({ version: -1 }).session(session).lean();
      if (!latest) throw httpError("Published results no longer exist.", 409, "RESULTS_NOT_PUBLISHED");
      const before = { reviewedPublicationVersion: appeal.reviewedPublicationVersion };
      const clock = await getFestivalNow(session);
      appeal.reviewedPublicationVersion = latest.version;
      appeal.lastReviewedAt = clock;
      appeal.reviewedBy = adminId;
      await appeal.save({ session });
      await appendAuditLog({
        actorType: "user", actorId: adminId, action: "appeal.review_refreshed",
        resourceType: "Appeal", resourceId: appeal._id, before,
        after: { reviewedPublicationVersion: latest.version },
        metadata: { eventId: String(appeal.eventId), appealId: String(appeal._id) }, session
      });
      return { appeal: appeal.toObject(), currentPublicationVersion: latest.version };
    }
  }));
}

export async function ruleAppeal({ appealId, adminId, decision, decisionReason, replacementScore, idempotencyKey }) {
  requireId(appealId, "appeal identifier"); requireId(adminId, "administrator identifier");
  if (!["accepted", "rejected"].includes(decision)) throw httpError("Decision must be accepted or rejected.", 422, "INVALID_INPUT");
  const reason = String(decisionReason || "").trim();
  if (!reason || reason.length > 1000) throw httpError("A non-empty decision reason of at most 1,000 characters is required.", 422, "DECISION_REASON_REQUIRED");
  if (decision === "accepted" && (!Number.isInteger(replacementScore) || replacementScore < 0 || replacementScore > 100)) {
    throw httpError("An accepted appeal requires a certified whole-number score from 0 through 100.", 422, "INVALID_REPLACEMENT_SCORE");
  }
  return withTransaction(async session => runIdempotent({
    session, operationType: "appeals.rule", scope: "appeal:" + String(appealId),
    actorId: adminId, clientKey: idempotencyKey,
    request: { appealId: String(appealId), decision, decisionReason: reason, replacementScore: replacementScore ?? null },
    execute: async () => {
      await assertAdminId(adminId, session);
      const appeal = await Appeal.findOne({ _id: appealId, status: "pending" }).session(session);
      if (!appeal) throw httpError("This appeal has already been ruled on or cannot be found.", 409, "APPEAL_ALREADY_DECIDED");
      const latest = await PublicationVersion.findOne({ eventId: appeal.eventId }).sort({ version: -1 }).session(session).lean();
      if (!latest) throw httpError("Published results no longer exist.", 409, "RESULTS_NOT_PUBLISHED");
      if (latest.version !== appeal.reviewedPublicationVersion) {
        throw httpError("The publication changed after the last review. Refresh the appeal before ruling.", 409, "STALE_PUBLICATION_VERSION");
      }
      const current = rankedResult(latest, appeal.entryId);
      if (!current) throw httpError("The appealed team is no longer ranked in the current publication.", 409, "TEAM_NOT_RANKED");
      const before = {
        status: appeal.status, publicationVersion: latest.version,
        criterion: appeal.criterion, currentScore: current[appeal.criterion + "Average"]
      };
      const clock = await getFestivalNow(session);
      let publication = null;
      if (decision === "accepted") {
        const scoreField = appeal.criterion + "Average";
        if (replacementScore === current[scoreField]) {
          throw httpError("The certified replacement score must differ from the current criterion score.", 422, "SCORE_UNCHANGED");
        }
        const results = latest.results.map(cloneResult);
        const target = results.find(item => String(item.entryId) === String(appeal.entryId));
        target[scoreField] = replacementScore;
        const updatedResults = rerank(results);
        const [created] = await PublicationVersion.create([{
          eventId: appeal.eventId, version: latest.version + 1, reason: "appeal_accepted",
          publishedAt: clock, publishedBy: adminId, results: updatedResults
        }], { session });
        publication = created;
        appeal.resultingPublicationVersion = created.version;
        const previousByEntry = new Map(latest.results.map(item => [String(item.entryId), item]));
        for (const item of updatedResults) {
          if (!item.qualified) continue;
          const previous = previousByEntry.get(String(item.entryId));
          const changed = !previous || previous.rank !== item.rank || previous.displayedTotal !== item.displayedTotal;
          const isAppellantTeam = String(item.entryId) === String(appeal.entryId);
          if (!changed && !isAppellantTeam) continue;
          const entry = await Entry.findById(item.entryId).select("memberIds teamId").session(session).lean();
          const recipients = isAppellantTeam
            ? [...new Set([...(entry?.memberIds || []).map(String), String(appeal.captainId)])]
            : (entry?.memberIds || []);
          for (const recipientId of recipients) {
            await createTask2Notice({
              recipientId, eventId: appeal.eventId, eventCode: item.eventCode, entryId: item.entryId,
              teamId: entry?.teamId || null, changeId: String(created._id), action: "results-published",
              title: "Competition results updated", message: "An accepted appeal updated the published results.",
              session
            });
          }
        }
        await appendAuditLog({
          actorType: "system", action: "results.publication.version_created",
          resourceType: "PublicationVersion", resourceId: created._id,
          after: { eventId: String(appeal.eventId), version: created.version, reason: "appeal_accepted" },
          metadata: { eventId: String(appeal.eventId), appealId: String(appeal._id) }, session
        });
      }
      if (decision === "rejected") {
        const entry = await Entry.findById(appeal.entryId).select("teamId").session(session).lean();
        await createTask2Notice({
          recipientId: appeal.captainId, eventId: appeal.eventId, eventCode: current.eventCode,
          entryId: appeal.entryId, teamId: entry?.teamId || null,
          changeId: "appeal-ruled:" + String(appeal._id), action: "appeal-ruled",
          reason, title: "Appeal decision", message: "Your appeal was reviewed and rejected. The published ranking is unchanged. Reason: " + reason,
          session
        });
      }
      appeal.status = decision;
      appeal.decidedBy = adminId;
      appeal.decidedAt = clock;
      appeal.decisionReason = reason;
      appeal.replacementScore = decision === "accepted" ? replacementScore : null;
      await appeal.save({ session });
      await appendAuditLog({
        actorType: "user", actorId: adminId, action: "appeal.ruled",
        resourceType: "Appeal", resourceId: appeal._id, before,
        after: { status: appeal.status, decisionReason: reason, replacementScore: appeal.replacementScore, resultingPublicationVersion: appeal.resultingPublicationVersion },
        metadata: { eventId: String(appeal.eventId), appealId: String(appeal._id) }, session
      });
      return { appeal: appeal.toObject(), publication: publication?.toObject?.() || null };
    }
  }));
}
