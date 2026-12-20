import { createAppeal, listAdminAppeals, refreshAppealReview, ruleAppeal } from "../../services/task3/appealService.js";

export async function submitAppeal(req, res, next) {
  try {
    const data = await createAppeal({
      eventId: req.params.eventId, entryId: req.params.entryId, captainId: req.user._id,
      criterion: req.body?.criterion, challengeReason: req.body?.challengeReason,
      idempotencyKey: req.get("Idempotency-Key")
    });
    res.status(data.idempotentReplay ? 200 : 201).json({ success: true, message: "Appeal submitted.", data });
  } catch (error) { next(error); }
}
export async function adminAppeals(req, res, next) {
  try {
    res.json({ success: true, data: await listAdminAppeals({
      actor: req.user, status: req.query.status, eventId: req.query.eventId
    }) });
  } catch (error) { next(error); }
}
export async function refreshReview(req, res, next) {
  try {
    const data = await refreshAppealReview({
      appealId: req.params.appealId, adminId: req.user._id,
      idempotencyKey: req.get("Idempotency-Key")
    });
    res.json({ success: true, message: "Appeal review refreshed against the latest publication.", data });
  } catch (error) { next(error); }
}
export async function decideAppeal(req, res, next) {
  try {
    const data = await ruleAppeal({
      appealId: req.params.appealId, adminId: req.user._id,
      decision: req.body?.decision, decisionReason: req.body?.decisionReason,
      replacementScore: req.body?.replacementScore,
      idempotencyKey: req.get("Idempotency-Key")
    });
    res.json({ success: true, message: "Appeal ruling recorded.", data });
  } catch (error) { next(error); }
}
