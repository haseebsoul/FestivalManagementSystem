import mongoose from "mongoose";
import Entry from "../../models/Entry.js";
import Event from "../../models/Event.js";
import Invoice from "../../models/Invoice.js";
import Payment from "../../models/Payment.js";
import RefundInstallment from "../../models/RefundInstallment.js";
import { withTransaction } from "../task2/transactionService.js";
import { getFestivalNow } from "../task2/clockProcessor.js";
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

export function roundHalfUpPaisa(value) {
  if (!Number.isFinite(value) || value < 0) throw httpError("A non-negative finite paisa amount is required.", 422);
  return Math.floor(value + 0.5);
}

export function roundHalfUpRatioPaisa(amountPaisa, numerator, denominator = 100) {
  if (!Number.isSafeInteger(amountPaisa) || amountPaisa < 0
    || !Number.isSafeInteger(numerator) || numerator < 0
    || !Number.isSafeInteger(denominator) || denominator <= 0
    || !Number.isSafeInteger(denominator * 2)
    || numerator > denominator) {
    throw httpError("A valid non-negative integer paisa ratio is required.", 422);
  }
  const product = amountPaisa * numerator;
  if (!Number.isSafeInteger(product) || !Number.isSafeInteger(product * 2 + denominator)) {
    throw httpError("The paisa calculation exceeds the safe integer range.", 422);
  }
  return Math.floor((product * 2 + denominator) / (denominator * 2));
}

export function voluntaryRefundEntitlementPaisa(verifiedPaisa) {
  if (!Number.isSafeInteger(verifiedPaisa) || verifiedPaisa < 0) {
    throw httpError("A valid non-negative integer paisa amount is required.", 422);
  }
  if (!Number.isSafeInteger(verifiedPaisa * 9 + 500)) {
    throw httpError("The paisa calculation exceeds the safe integer range.", 422);
  }
  // 90% of verified payments, rounded half-up to a whole PKR amount, never
  // exceeding the verified total. verifiedPaisa * 9 / 1000 is rupees.
  return Math.min(verifiedPaisa, Math.floor((verifiedPaisa * 9 + 500) / 1000) * 100);
}

export function calculateEarlyBirdDiscount(basePaisa) {
  if (!Number.isSafeInteger(basePaisa) || basePaisa < 0) throw httpError("Base amount must be a non-negative whole paisa amount.", 422);
  return roundHalfUpRatioPaisa(basePaisa, 20, 100);
}

export function calculateInvoiceAmounts({ fee, feePaisa, openingAt, closingAt, confirmedAt }) {
  const basePaisa = Number.isInteger(feePaisa) && feePaisa >= 0
    ? feePaisa
    : Number.isInteger(fee) && fee >= 0 ? fee * 100 : null;
  if (!Number.isInteger(basePaisa)) throw httpError("Event fee must be a non-negative whole paisa amount.", 422);
  const opening = new Date(openingAt).getTime();
  const closing = new Date(closingAt).getTime();
  const confirmed = new Date(confirmedAt).getTime();
  if (![opening, closing, confirmed].every(Number.isFinite) || opening >= closing) {
    throw httpError("The event registration window or original confirmation time is invalid.", 422);
  }
  const midpoint = opening + (closing - opening) / 2;
  const earlyBirdEligible = confirmed < midpoint;
  const discountPaisa = earlyBirdEligible ? calculateEarlyBirdDiscount(basePaisa) : 0;
  return {
    basePaisa,
    discountPaisa,
    totalPaisa: basePaisa - discountPaisa,
    earlyBirdEligible
  };
}

export async function ensureInvoiceForConfirmedEntry(entryId, session) {
  if (!session) throw new TypeError("A MongoDB session is required to create an invoice.");
  requireObjectId(entryId, "entry identifier");
  const entry = await Entry.findById(entryId).session(session).lean();
  if (!entry) throw httpError("Entry not found.", 404, "NOT_FOUND");
  if (entry.status !== "confirmed" || !entry.confirmedAt) {
    throw httpError("Only an entry with an original confirmation timestamp can receive an invoice.", 409, "CONFLICT");
  }

  const existing = await Invoice.findOne({ entryId: entry._id }).session(session).lean();
  if (existing) return existing;

  const event = await Event.findById(entry.eventId).session(session).lean();
  if (!event) throw httpError("Event not found for this entry.", 404, "NOT_FOUND");
  const amounts = calculateInvoiceAmounts({
    fee: event.fee,
    feePaisa: event.feePaisa,
    openingAt: event.openingAt,
    closingAt: event.closingAt,
    confirmedAt: entry.confirmedAt
  });
  const status = amounts.totalPaisa === 0 ? "settled" : "pending";
  const invoiceData = {
    entryId: entry._id,
    eventId: event._id,
    memberId: entry.originalCaptainId,
    ...amounts,
    status,
    confirmedAt: entry.confirmedAt,
    settledAt: status === "settled" ? entry.confirmedAt : null,
    version: 0
  };
  const [created] = await Invoice.create([invoiceData], { session });
  return created.toObject();
}

export async function backfillConfirmedInvoices() {
  return withTransaction(async (session) => {
    const entries = await Entry.find({ status: "confirmed" }).sort({ confirmedAt: 1, _id: 1 }).session(session).lean();
    let created = 0;
    for (const entry of entries) {
      const prior = await Invoice.exists({ entryId: entry._id }).session(session);
      if (!prior) {
        await ensureInvoiceForConfirmedEntry(entry._id, session);
        created += 1;
      }
    }
    return { scanned: entries.length, created };
  });
}

async function getOutstandingPaisa(invoice, session) {
  const verified = await Payment.aggregate([
    { $match: { invoiceId: invoice._id, status: "verified" } },
    { $group: { _id: null, total: { $sum: "$amountPaisa" } } }
  ]).session(session);
  return Math.max(0, invoice.totalPaisa - (verified[0]?.total || 0));
}

export async function submitPayment({
  entryId, actorId, amountPaisa, reference, idempotencyKey
}) {
  requireObjectId(entryId, "entry identifier");
  requireObjectId(actorId, "participant identifier");
  const cleanReference = String(reference || "").trim();
  const normalizedReference = cleanReference.toLowerCase();
  if (!cleanReference || cleanReference.length > 120) throw httpError("A payment reference between 1 and 120 characters is required.", 422);
  if (!Number.isInteger(amountPaisa) || amountPaisa < 1) throw httpError("Payment amount must be a positive whole paisa amount.", 422);

  return withTransaction(async (session) => runIdempotent({
    session,
    operationType: "billing.payment.submit",
    scope: "entry:" + String(entryId),
    actorId,
    clientKey: idempotencyKey,
    request: { entryId: String(entryId), amountPaisa, normalizedReference },
    execute: async () => {
      const entry = await Entry.findById(entryId).session(session);
      if (!entry) throw httpError("Entry not found.", 404, "NOT_FOUND");
      if (String(entry.originalCaptainId) !== String(actorId)) {
        throw httpError("Only the workshop entrant or recorded team captain may submit payment.", 403, "FORBIDDEN");
      }
      if (entry.status !== "confirmed" || !entry.active) {
        throw httpError("Payment can be submitted only for a confirmed active entry.", 409, "CONFLICT");
      }
      const invoice = await ensureInvoiceForConfirmedEntry(entry._id, session);
      if (invoice.status !== "pending") throw httpError("This invoice is already settled or void.", 409, "CONFLICT");
      const pending = await Payment.findOne({ entryId, status: "pending" }).session(session).lean();
      if (pending) throw httpError("A payment is already awaiting verification for this entry.", 409, "CONFLICT");
      const outstandingPaisa = await getOutstandingPaisa(invoice, session);
      if (outstandingPaisa <= 0) throw httpError("No outstanding invoice balance remains.", 409, "CONFLICT");
      if (amountPaisa !== outstandingPaisa) {
        throw httpError("Payment must equal the full outstanding invoice balance.", 422, "INVALID_INPUT", { outstandingPaisa });
      }
      const duplicate = await Payment.findOne({ normalizedReference }).session(session).lean();
      if (duplicate) throw httpError("This payment reference has already been used.", 409, "CONFLICT");
      const submittedAt = await getFestivalNow(session);
      const [payment] = await Payment.create([{
        entryId,
        invoiceId: invoice._id,
        amountPaisa,
        reference: cleanReference,
        normalizedReference,
        status: "pending",
        submittedBy: actorId,
        submittedAt,
        version: 0
      }], { session });
      await appendAuditLog({
        actorType: "user", actorId, action: "payment.submitted",
        resourceType: "Payment", resourceId: payment._id, before: null,
        after: { entryId: String(entryId), amountPaisa, reference: cleanReference, status: "pending" },
        metadata: { eventId: String(entry.eventId), entryId: String(entryId) }, session
      });
      return { payment: payment.toObject(), outstandingPaisa };
    }
  }));
}

export async function listPendingPayments() {
  const payments = await Payment.find({ status: "pending" })
    .sort({ createdAt: 1, _id: 1 })
    .populate({ path: "entryId", select: "eventCode format originalCaptainSnapshot originalRoster" })
    .populate({ path: "invoiceId", select: "basePaisa discountPaisa totalPaisa status" })
    .lean();
  return payments;
}

export async function verifyPayment({ paymentId, adminId, expectedVersion, idempotencyKey }) {
  requireObjectId(paymentId, "payment identifier");
  requireObjectId(adminId, "administrator identifier");
  if (!Number.isInteger(expectedVersion) || expectedVersion < 0) throw httpError("A valid payment version is required.", 422);
  return withTransaction(async (session) => runIdempotent({
    session,
    operationType: "billing.payment.verify",
    scope: "payment:" + String(paymentId),
    actorId: adminId,
    clientKey: idempotencyKey,
    request: { paymentId: String(paymentId), expectedVersion },
    execute: async () => {
      const payment = await Payment.findOne({ _id: paymentId, status: "pending", version: expectedVersion }).session(session);
      if (!payment) throw httpError("Pending payment not found or its version is stale.", 409, "STALE_VERSION");
      const invoice = await Invoice.findById(payment.invoiceId).session(session);
      if (!invoice || invoice.status !== "pending") throw httpError("The invoice is no longer payable.", 409, "CONFLICT");
      const outstandingPaisa = await getOutstandingPaisa(invoice, session);
      if (payment.amountPaisa !== outstandingPaisa) throw httpError("The submitted amount no longer matches the outstanding balance.", 409, "CONFLICT");
      const clock = await getFestivalNow(session);
      const updatedPayment = await Payment.findOneAndUpdate(
        { _id: payment._id, status: "pending", version: expectedVersion },
        { $set: { status: "verified", verifiedBy: adminId, verifiedAt: clock }, $inc: { version: 1 } },
        { returnDocument: "after", session, runValidators: true }
      );
      if (!updatedPayment) throw httpError("Payment changed during verification.", 409, "STALE_VERSION");
      const updatedInvoice = await Invoice.findOneAndUpdate(
        { _id: invoice._id, status: "pending", version: invoice.version },
        { $set: { status: "settled", settledAt: clock }, $inc: { version: 1 } },
        { returnDocument: "after", session, runValidators: true }
      );
      if (!updatedInvoice) throw httpError("The invoice changed during verification.", 409, "STALE_VERSION");
      await appendAuditLog({
        actorType: "user", actorId: adminId, action: "payment.verified",
        resourceType: "Payment", resourceId: updatedPayment._id,
        before: { status: "pending", invoiceStatus: "pending" },
        after: { status: "verified", invoiceStatus: "settled", entryId: String(payment.entryId), amountPaisa: payment.amountPaisa, reference: payment.reference },
        metadata: { eventId: String(invoice.eventId), entryId: String(payment.entryId) }, session
      });
      return { payment: updatedPayment.toObject(), invoice: updatedInvoice.toObject() };
    }
  }));
}

export async function rejectPayment({ paymentId, adminId, expectedVersion, rejectionReason, idempotencyKey }) {
  requireObjectId(paymentId, "payment identifier");
  requireObjectId(adminId, "administrator identifier");
  if (!Number.isInteger(expectedVersion) || expectedVersion < 0) throw httpError("A valid payment version is required.", 422);
  const reason = String(rejectionReason || "").trim();
  if (!reason || reason.length > 1000) throw httpError("A non-empty rejection reason of at most 1,000 characters is required.", 422);
  return withTransaction(async (session) => runIdempotent({
    session,
    operationType: "billing.payment.reject",
    scope: "payment:" + String(paymentId),
    actorId: adminId,
    clientKey: idempotencyKey,
    request: { paymentId: String(paymentId), expectedVersion, rejectionReason: reason },
    execute: async () => {
      const payment = await Payment.findOne({ _id: paymentId, status: "pending", version: expectedVersion }).session(session);
      if (!payment) throw httpError("Pending payment not found or its version is stale.", 409, "STALE_VERSION");
      const invoice = await Invoice.findById(payment.invoiceId).select("eventId").session(session).lean();
      const rejectedAt = await getFestivalNow(session);
      const updatedPayment = await Payment.findOneAndUpdate(
        { _id: payment._id, status: "pending", version: expectedVersion },
        { $set: { status: "rejected", rejectionReason: reason, rejectedAt }, $inc: { version: 1 } },
        { returnDocument: "after", session, runValidators: true }
      );
      if (!updatedPayment) throw httpError("Payment changed during rejection.", 409, "STALE_VERSION");
      await appendAuditLog({
        actorType: "user", actorId: adminId, action: "payment.rejected",
        resourceType: "Payment", resourceId: updatedPayment._id,
        before: { status: "pending" },
        after: { status: "rejected", entryId: String(payment.entryId), amountPaisa: payment.amountPaisa, reference: payment.reference, rejectionReason: reason },
        metadata: { eventId: invoice ? String(invoice.eventId) : null, entryId: String(payment.entryId) }, session
      });
      return { payment: updatedPayment.toObject() };
    }
  }));
}

export async function getEntryStatement(entryId, actorId) {
  requireObjectId(entryId, "entry identifier");
  requireObjectId(actorId, "participant identifier");
  const entry = await Entry.findById(entryId).lean();
  if (!entry) throw httpError("Entry not found.", 404, "NOT_FOUND");
  const rosterIds = new Set([
    ...(entry.memberIds || []).map(String),
    ...(entry.originalRoster || []).map((member) => String(member.participantId))
  ]);
  if (!rosterIds.has(String(actorId))) throw httpError("You are not a submitted member of this entry.", 403, "FORBIDDEN");

  let invoice = await Invoice.findOne({ entryId }).lean();
  if (!invoice && entry.status === "confirmed") {
    invoice = await withTransaction((session) => ensureInvoiceForConfirmedEntry(entryId, session));
  }
  if (!invoice) throw httpError("No invoice exists for this entry.", 404, "NOT_FOUND");
  const [payments, refunds] = await Promise.all([
    Payment.find({ entryId }).sort({ createdAt: 1, _id: 1 }).lean(),
    RefundInstallment.find({ entryId }).sort({ issuedAt: 1, _id: 1 }).lean()
  ]);
  return { entry: { id: String(entry._id), eventCode: entry.eventCode, status: entry.status }, invoice, payments, refunds };
}
