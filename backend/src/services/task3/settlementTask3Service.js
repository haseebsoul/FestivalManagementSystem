import mongoose from "mongoose";
import Invoice from "../../models/Invoice.js";
import Payment from "../../models/Payment.js";
import RefundInstallment from "../../models/RefundInstallment.js";
import Entry from "../../models/Entry.js";
import { withTransaction } from "../task2/transactionService.js";
import { getFestivalNow } from "../task2/clockProcessor.js";
import { settleWaitingClaims } from "../task2/settlementService.js";
import { ensureInvoiceForConfirmedEntry, voluntaryRefundEntitlementPaisa } from "./billingService.js";
import { runIdempotent } from "./idempotencyService.js";
import { appendAuditLog } from "./auditService.js";

function httpError(message, statusCode = 400, code = "INVALID_INPUT", details = null) {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.code = code;
  if (details) error.details = details;
  return error;
}
function requireObjectId(value, label) {
  if (!mongoose.isValidObjectId(value)) throw httpError("Invalid " + label + ".", 400, "INVALID_INPUT");
}

export async function settleEntryWithdrawal({ entryId, withdrawalType, session, reason = null }) {
  if (!session) throw new TypeError("A MongoDB session is required for withdrawal settlement.");
  requireObjectId(entryId, "entry identifier");
  if (!["voluntary", "organizer", "admin", "cancellation"].includes(withdrawalType)) throw httpError("Invalid withdrawal settlement type.", 422);
  const entry = await Entry.findById(entryId).session(session);
  if (!entry) throw httpError("Entry not found.", 404, "NOT_FOUND");
  if (entry.status !== "confirmed") return { entitlementPaisa: 0, voidedPayments: 0, unchanged: true };

  const invoice = await ensureInvoiceForConfirmedEntry(entry._id, session);
  const verified = await Payment.aggregate([
    { $match: { invoiceId: invoice._id, status: "verified" } },
    { $group: { _id: null, total: { $sum: "$amountPaisa" } } }
  ]).session(session);
  const verifiedPaisa = verified[0]?.total || 0;
  const entitlementPaisa = withdrawalType === "voluntary" ? voluntaryRefundEntitlementPaisa(verifiedPaisa) : verifiedPaisa;
  const clock = await getFestivalNow(session);

  const updatedInvoice = await Invoice.findOneAndUpdate(
    { _id: invoice._id, version: invoice.version },
    { $set: {
      status: "void", settledAt: null, refundEntitlementPaisa: entitlementPaisa,
      refundedPaisa: 0, withdrawalType, withdrawnAt: clock,
      voidReason: reason ? String(reason).trim().slice(0, 1000) : null
    }, $inc: { version: 1 } },
    { returnDocument: "after", session, runValidators: true }
  );
  if (!updatedInvoice) throw httpError("Invoice changed during withdrawal settlement.", 409, "STALE_VERSION");

  const pending = await Payment.find({ invoiceId: invoice._id, status: "pending" }).session(session);
  for (const payment of pending) {
    const updatedPayment = await Payment.findOneAndUpdate(
      { _id: payment._id, status: "pending", version: payment.version },
      { $set: { status: "void", voidedAt: clock }, $inc: { version: 1 } },
      { returnDocument: "after", session, runValidators: true }
    );
    if (!updatedPayment) throw httpError("Payment changed during withdrawal settlement.", 409, "STALE_VERSION");
  }
  return { entitlementPaisa, voidedPayments: pending.length, verifiedPaisa };
}

export async function settleOpenEventsAfterWithdrawal(session, clock = null) {
  if (!session) throw new TypeError("A MongoDB session is required.");
  return settleWaitingClaims(session, clock || await getFestivalNow(session));
}
export async function settleOpenEventsAfterScheduleChange(session, clock = null) {
  if (!session) throw new TypeError("A MongoDB session is required.");
  return settleWaitingClaims(session, clock || await getFestivalNow(session));
}

export async function createRefundInstallment({ entryId, adminId, amountPaisa, transactionId, idempotencyKey, expectedInvoiceVersion }) {
  requireObjectId(entryId, "entry identifier");
  requireObjectId(adminId, "administrator identifier");
  const transaction = String(transactionId || "").trim();
  if (!transaction || transaction.length > 120) throw httpError("A refund transaction ID is required.", 422);
  if (!Number.isInteger(amountPaisa) || amountPaisa <= 0) throw httpError("Refund amount must be a positive whole paisa amount.", 422);
  if (!Number.isInteger(expectedInvoiceVersion) || expectedInvoiceVersion < 0) throw httpError("A valid invoice version is required.", 422);

  return withTransaction(async (session) => runIdempotent({
    session,
    operationType: "billing.refund.installment",
    scope: "entry:" + String(entryId),
    actorId: adminId,
    clientKey: idempotencyKey,
    request: { entryId: String(entryId), amountPaisa, transactionId: transaction, expectedInvoiceVersion },
    execute: async () => {
      const invoice = await Invoice.findOne({ entryId }).session(session);
      if (!invoice || invoice.status !== "void") throw httpError("A void invoice with a refund entitlement is required.", 409, "CONFLICT");
      if (invoice.version !== expectedInvoiceVersion) throw httpError("The refund balance changed. Reload the statement.", 409, "STALE_VERSION");
      if (await RefundInstallment.exists({ transactionId: transaction }).session(session)) throw httpError("This refund transaction ID has already been recorded.", 409, "CONFLICT");
      const paid = await RefundInstallment.aggregate([
        { $match: { invoiceId: invoice._id } },
        { $group: { _id: null, total: { $sum: "$amountPaisa" } } }
      ]).session(session);
      const refunded = paid[0]?.total || 0;
      const remaining = invoice.refundEntitlementPaisa - refunded;
      if (amountPaisa > remaining) throw httpError("Refund installment exceeds the remaining entitlement.", 409, "CONFLICT", { remainingRefundPaisa: remaining });
      const clock = await getFestivalNow(session);
      const [installment] = await RefundInstallment.create([{
        entryId, invoiceId: invoice._id, amountPaisa, transactionId: transaction, issuedBy: adminId, issuedAt: clock
      }], { session });
      const updatedInvoice = await Invoice.findOneAndUpdate(
        { _id: invoice._id, version: expectedInvoiceVersion, status: "void" },
        { $set: { refundedPaisa: refunded + amountPaisa }, $inc: { version: 1 } },
        { returnDocument: "after", session, runValidators: true }
      );
      if (!updatedInvoice) throw httpError("The refund balance changed. Reload the statement.", 409, "STALE_VERSION");
      await appendAuditLog({
        actorType: "user", actorId: adminId, action: "refund.installment_recorded",
        resourceType: "RefundInstallment", resourceId: installment._id,
        before: { remainingRefundPaisa: remaining },
        after: { entryId: String(entryId), amountPaisa, transactionId: transaction, remainingRefundPaisa: remaining - amountPaisa },
        metadata: { eventId: String(invoice.eventId), entryId: String(entryId) }, session
      });
      return { installment: installment.toObject(), remainingRefundPaisa: remaining - amountPaisa, invoiceVersion: updatedInvoice.version };
    }
  }));
}

export async function listRefundDueInvoices() {
  const invoices = await Invoice.find({
    status: "void",
    refundEntitlementPaisa: { $gt: 0 }
  }).sort({ withdrawnAt: 1, _id: 1 })
    .populate({ path: "entryId", select: "eventCode format originalCaptainSnapshot status" })
    .populate({ path: "eventId", select: "code title" })
    .lean();
  if (!invoices.length) return [];
  // Remaining balance comes from the installment ledger, not the
  // denormalized refundedPaisa counter, so drift cannot hide a balance.
  const paid = await RefundInstallment.aggregate([
    { $match: { invoiceId: { $in: invoices.map(invoice => invoice._id) } } },
    { $group: { _id: "$invoiceId", total: { $sum: "$amountPaisa" } } }
  ]);
  const paidByInvoice = new Map(paid.map(row => [String(row._id), row.total]));
  return invoices
    .map(invoice => ({
      ...invoice,
      refundedPaisa: paidByInvoice.get(String(invoice._id)) || 0,
      remainingRefundPaisa: invoice.refundEntitlementPaisa - (paidByInvoice.get(String(invoice._id)) || 0)
    }))
    .filter(invoice => invoice.remainingRefundPaisa > 0);
}
