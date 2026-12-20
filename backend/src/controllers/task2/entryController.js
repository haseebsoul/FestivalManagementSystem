import {
  getParticipantAllowance,
  getParticipantEventAvailability,
  getParticipantEntryHistory,
  getParticipantTask2Overview,
  submitEventEntry,
  withdrawEntry
} from "../../services/task2/entryService.js";

export async function overview(req, res, next) {
  try { res.json({ success: true, data: await getParticipantTask2Overview(req.user._id) }); }
  catch (error) { next(error); }
}

export async function availability(req, res, next) {
  try { res.json({ success: true, data: await getParticipantEventAvailability(req.user._id, req.params.code) }); }
  catch (error) { next(error); }
}

export async function entries(req, res, next) {
  try { res.json({ success: true, data: await getParticipantEntryHistory(req.user._id) }); }
  catch (error) { next(error); }
}

export async function allowance(req, res, next) {
  try { res.json({ success: true, data: await getParticipantAllowance(req.user._id) }); }
  catch (error) { next(error); }
}

export async function submit(req, res, next) {
  try {
    const data = await submitEventEntry(req.user._id, req.params.code, req.body || {}, req.get("Idempotency-Key"));
    res.status(data.idempotentReplay ? 200 : 201).json({
      success: true,
      message: data.idempotentReplay ? "Existing entry returned." : "Entry request processed.",
      data
    });
  } catch (error) { next(error); }
}

export async function withdraw(req, res, next) {
  try {
    const data = await withdrawEntry({
      entryId: req.params.entryId,
      actorId: req.user._id,
      reason: req.body?.reason
    });
    res.status(200).json({ success: true, message: data.unchanged ? "Entry was already inactive." : "Entry withdrawn.", data });
  } catch (error) { next(error); }
}

export async function adminWithdraw(req, res, next) {
  try {
    const data = await withdrawEntry({
      entryId: req.params.entryId,
      actorId: req.user._id,
      adminId: req.user._id,
      reason: req.body?.reason
    });
    res.status(200).json({
      success: true,
      message: data.unchanged ? "Entry was already inactive." : "Entry withdrawn with full verified-payment refund entitlement.",
      data
    });
  } catch (error) { next(error); }
}
