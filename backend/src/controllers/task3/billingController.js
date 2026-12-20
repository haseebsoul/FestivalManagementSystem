import {
  backfillConfirmedInvoices,
  getEntryStatement,
  listPendingPayments,
  rejectPayment,
  submitPayment,
  verifyPayment
} from "../../services/task3/billingService.js";

export async function statement(req, res, next) {
  try { res.json({ success: true, data: await getEntryStatement(req.params.entryId, req.user._id) }); }
  catch (error) { next(error); }
}

export async function submit(req, res, next) {
  try {
    const data = await submitPayment({
      entryId: req.params.entryId,
      actorId: req.user._id,
      amountPaisa: req.body?.amountPaisa,
      reference: req.body?.reference,
      idempotencyKey: req.get("Idempotency-Key")
    });
    res.status(data.idempotentReplay ? 200 : 201).json({ success: true, message: "Payment submitted for verification.", data });
  } catch (error) { next(error); }
}

export async function pending(req, res, next) {
  try { res.json({ success: true, data: await listPendingPayments() }); }
  catch (error) { next(error); }
}

export async function verify(req, res, next) {
  try {
    const data = await verifyPayment({
      paymentId: req.params.paymentId,
      adminId: req.user._id,
      expectedVersion: req.body?.expectedVersion,
      idempotencyKey: req.get("Idempotency-Key")
    });
    res.json({ success: true, message: "Payment verified and invoice settled.", data });
  } catch (error) { next(error); }
}

export async function reject(req, res, next) {
  try {
    const data = await rejectPayment({
      paymentId: req.params.paymentId,
      adminId: req.user._id,
      expectedVersion: req.body?.expectedVersion,
      rejectionReason: req.body?.rejectionReason,
      idempotencyKey: req.get("Idempotency-Key")
    });
    res.json({ success: true, message: "Payment rejected.", data });
  } catch (error) { next(error); }
}

export async function backfill(req, res, next) {
  try { res.json({ success: true, message: "Confirmed-entry invoices reconciled.", data: await backfillConfirmedInvoices() }); }
  catch (error) { next(error); }
}
