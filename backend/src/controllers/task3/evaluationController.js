import { getJudgeEvaluationQueue, saveEvaluationDraft, submitJudgeEvaluation } from "../../services/task3/evaluationService.js";
import { getOrganizerPublicationPreview, publishEventResults, getPublicResults } from "../../services/task3/publicationService.js";

export async function judgeQueue(req, res, next) {
  try { res.json({ success: true, data: await getJudgeEvaluationQueue(req.user._id) }); }
  catch (error) { next(error); }
}
export async function saveDraft(req, res, next) {
  try {
    const data = await saveEvaluationDraft({
      entryId: req.params.entryId, judgeId: req.user._id, scores: req.body?.scores,
      expectedRevision: req.body?.expectedRevision, idempotencyKey: req.get("Idempotency-Key")
    });
    res.status(data.idempotentReplay ? 200 : 201).json({ success: true, data });
  } catch (error) { next(error); }
}
export async function submit(req, res, next) {
  try {
    const data = await submitJudgeEvaluation({
      entryId: req.params.entryId, judgeId: req.user._id, scores: req.body?.scores,
      expectedRevision: req.body?.expectedRevision, idempotencyKey: req.get("Idempotency-Key")
    });
    res.status(data.idempotentReplay ? 200 : 201).json({ success: true, data });
  } catch (error) { next(error); }
}
export async function organizerPreview(req, res, next) {
  try { res.json({ success: true, data: await getOrganizerPublicationPreview({ eventId: req.params.eventId, actor: req.user }) }); }
  catch (error) { next(error); }
}
export async function publish(req, res, next) {
  try {
    const data = await publishEventResults({ eventId: req.params.eventId, actor: req.user, idempotencyKey: req.get("Idempotency-Key") });
    res.status(data.idempotentReplay ? 200 : 201).json({ success: true, data });
  } catch (error) { next(error); }
}
export async function publicResults(req, res, next) {
  try { res.json({ success: true, data: await getPublicResults(req.params.eventCode, req.query.version) }); }
  catch (error) { next(error); }
}
