import { createRefundInstallment, listRefundDueInvoices } from "../../services/task3/settlementTask3Service.js";

export async function issueRefund(req, res, next) {
  try {
    const data = await createRefundInstallment({
      entryId: req.body?.entryId,
      adminId: req.user._id,
      amountPaisa: req.body?.amountPaisa,
      transactionId: req.body?.transactionId,
      expectedInvoiceVersion: req.body?.expectedInvoiceVersion,
      idempotencyKey: req.get("Idempotency-Key")
    });
    res.status(data.idempotentReplay ? 200 : 201).json({ success: true, message: "Refund installment recorded.", data });
  } catch (error) { next(error); }
}

export async function refundDue(req, res, next) {
  try { res.json({ success: true, data: await listRefundDueInvoices() }); }
  catch (error) { next(error); }
}
