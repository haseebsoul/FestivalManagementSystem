import mongoose from "mongoose";
import Event from "../../models/Event.js";
import Entry from "../../models/Entry.js";
import Invoice from "../../models/Invoice.js";
import Payment from "../../models/Payment.js";
import RefundInstallment from "../../models/RefundInstallment.js";
import AuditLog from "../../models/AuditLog.js";
import User from "../../models/User.js";
import { getFestivalNow } from "../task2/clockProcessor.js";

function httpError(message, statusCode, code) {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.code = code;
  return error;
}
function assertAdmin(actor) {
  if (actor?.role !== "admin") {
    throw httpError("Financial and status reports are restricted to administrators.", 403, "FORBIDDEN");
  }
}
function addPaisa(target, key, amount) {
  const value = Number(amount || 0);
  if (!Number.isSafeInteger(value) || value < 0) throw new Error("A report source contains an invalid paisa amount.");
  target[key] = (target[key] || 0) + value;
}
function emptyRow(event) {
  return {
    eventId: String(event._id), code: event.code, title: event.title,
    organizerId: event.organizerId ? String(event.organizerId) : null,
    cancelledAt: event.cancelledAt || null, publicationStatus: event.publicationStatus,
    invoicedPaisa: 0, voidInvoicedPaisa: 0, verifiedPaisa: 0, verifiedReceiptsPaisa: 0,
    pendingPaisa: 0, refundedPaisa: 0, refundsPaidPaisa: 0,
    refundEntitlementPaisa: 0, refundsOutstandingPaisa: 0, netRetainedPaisa: 0,
    preCancellationVerifiedPaisa: 0, preCancellationPendingPaisa: 0,
    entryCounts: { confirmed: 0, waiting: 0, withdrawn: 0, expired: 0, total: 0 },
    invoiceCounts: { pending: 0, settled: 0, void: 0 },
    paymentCounts: { pending: 0, verified: 0, rejected: 0, void: 0 },
    refundInstallmentCount: 0
  };
}
function emptyTotals() {
  const row = emptyRow({ _id: "totals", code: null, title: null });
  delete row.eventId; delete row.code; delete row.title; delete row.organizerId;
  delete row.cancelledAt; delete row.publicationStatus;
  return row;
}

async function collectReport({ organizerId = null, eventId = null } = {}) {
  const eventQuery = {};
  if (organizerId) {
    if (!mongoose.isValidObjectId(organizerId)) throw httpError("Invalid organizer filter.", 422, "INVALID_INPUT");
    eventQuery.organizerId = organizerId;
  }
  if (eventId) {
    if (!mongoose.isValidObjectId(eventId)) throw httpError("Invalid event filter.", 422, "INVALID_INPUT");
    eventQuery._id = eventId;
  }
  const events = await Event.find(eventQuery)
    .select("code title cancelledAt publicationStatus organizerId").sort({ code: 1 }).lean();
  const eventIds = events.map(event => event._id);
  const [invoices, allEntries] = await Promise.all([
    Invoice.find({ eventId: { $in: eventIds } })
      .select("eventId entryId totalPaisa status refundEntitlementPaisa").lean(),
    Entry.find({ eventId: { $in: eventIds } }).select("eventId status").lean()
  ]);
  const entryIds = allEntries.map(entry => entry._id);
  const [payments, refunds] = await Promise.all([
    Payment.find({ entryId: { $in: entryIds } })
      .select("entryId amountPaisa status createdAt submittedAt verifiedAt voidedAt").lean(),
    RefundInstallment.find({ entryId: { $in: entryIds } })
      .select("entryId invoiceId amountPaisa issuedAt").lean()
  ]);
  const eventById = new Map(events.map(item => [String(item._id), item]));
  const entryEvent = new Map(allEntries.map(item => [String(item._id), String(item.eventId)]));
  const rows = new Map(events.map(event => [String(event._id), emptyRow(event)]));
  const totals = emptyTotals();

  for (const entry of allEntries) {
    const row = rows.get(String(entry.eventId));
    if (!row) continue;
    row.entryCounts[entry.status] = (row.entryCounts[entry.status] || 0) + 1;
    row.entryCounts.total += 1;
    totals.entryCounts[entry.status] = (totals.entryCounts[entry.status] || 0) + 1;
    totals.entryCounts.total += 1;
  }
  const paidByInvoice = new Map();
  for (const refund of refunds) {
    paidByInvoice.set(String(refund.invoiceId), (paidByInvoice.get(String(refund.invoiceId)) || 0) + refund.amountPaisa);
  }
  for (const invoice of invoices) {
    const row = rows.get(String(invoice.eventId));
    if (!row) continue;
    if (invoice.status === "void") {
      addPaisa(row, "voidInvoicedPaisa", invoice.totalPaisa);
      addPaisa(totals, "voidInvoicedPaisa", invoice.totalPaisa);
    } else {
      addPaisa(row, "invoicedPaisa", invoice.totalPaisa);
      addPaisa(totals, "invoicedPaisa", invoice.totalPaisa);
    }
    const entitlement = Number(invoice.refundEntitlementPaisa || 0);
    const outstanding = Math.max(0, entitlement - (paidByInvoice.get(String(invoice._id)) || 0));
    addPaisa(row, "refundEntitlementPaisa", entitlement);
    addPaisa(totals, "refundEntitlementPaisa", entitlement);
    addPaisa(row, "refundsOutstandingPaisa", outstanding);
    addPaisa(totals, "refundsOutstandingPaisa", outstanding);
    row.invoiceCounts[invoice.status] = (row.invoiceCounts[invoice.status] || 0) + 1;
    totals.invoiceCounts[invoice.status] = (totals.invoiceCounts[invoice.status] || 0) + 1;
  }
  for (const payment of payments) {
    const row = rows.get(entryEvent.get(String(payment.entryId)));
    if (!row) continue;
    row.paymentCounts[payment.status] = (row.paymentCounts[payment.status] || 0) + 1;
    totals.paymentCounts[payment.status] = (totals.paymentCounts[payment.status] || 0) + 1;
    if (payment.status === "verified") {
      addPaisa(row, "verifiedPaisa", payment.amountPaisa);
      addPaisa(totals, "verifiedPaisa", payment.amountPaisa);
    } else if (payment.status === "pending") {
      addPaisa(row, "pendingPaisa", payment.amountPaisa);
      addPaisa(totals, "pendingPaisa", payment.amountPaisa);
    }
    const event = eventById.get(entryEvent.get(String(payment.entryId)));
    const paymentTime = payment.submittedAt || payment.verifiedAt || payment.createdAt;
    if (event?.cancelledAt && paymentTime && new Date(paymentTime) <= new Date(event.cancelledAt)) {
      if (payment.status === "verified") {
        addPaisa(row, "preCancellationVerifiedPaisa", payment.amountPaisa);
        addPaisa(totals, "preCancellationVerifiedPaisa", payment.amountPaisa);
      } else if (payment.status === "pending" ||
        (payment.status === "void" && payment.voidedAt && new Date(payment.voidedAt).getTime() === new Date(event.cancelledAt).getTime())) {
        addPaisa(row, "preCancellationPendingPaisa", payment.amountPaisa);
        addPaisa(totals, "preCancellationPendingPaisa", payment.amountPaisa);
      }
    }
  }
  for (const refund of refunds) {
    const row = rows.get(entryEvent.get(String(refund.entryId)));
    if (!row) continue;
    addPaisa(row, "refundedPaisa", refund.amountPaisa);
    addPaisa(totals, "refundedPaisa", refund.amountPaisa);
    row.refundInstallmentCount += 1;
    totals.refundInstallmentCount += 1;
  }
  for (const row of [...rows.values(), totals]) {
    row.verifiedReceiptsPaisa = row.verifiedPaisa;
    row.refundsPaidPaisa = row.refundedPaisa;
    row.netRetainedPaisa = row.verifiedPaisa - row.refundedPaisa;
  }
  return {
    generatedAt: await getFestivalNow().catch(() => new Date()),
    currency: "PKR", unit: "paisa",
    filters: { organizerId: organizerId ? String(organizerId) : null, eventId: eventId ? String(eventId) : null },
    totals, byEvent: [...rows.values()]
  };
}

export async function getFinancialReport({ actor, organizerId = null, eventId = null }) {
  assertAdmin(actor);
  return collectReport({ organizerId, eventId });
}

export async function getStatusReport({ actor, organizerId = null, eventId = null }) {
  assertAdmin(actor);
  const report = await collectReport({ organizerId, eventId });
  return {
    generatedAt: report.generatedAt,
    filters: report.filters,
    totals: {
      entryCounts: report.totals.entryCounts,
      invoiceCounts: report.totals.invoiceCounts,
      paymentCounts: report.totals.paymentCounts,
      refundInstallmentCount: report.totals.refundInstallmentCount
    },
    byEvent: report.byEvent.map(event => ({
      eventId: event.eventId, code: event.code, title: event.title,
      organizerId: event.organizerId, cancelledAt: event.cancelledAt,
      publicationStatus: event.publicationStatus, entryCounts: event.entryCounts,
      invoiceCounts: event.invoiceCounts, paymentCounts: event.paymentCounts,
      refundInstallmentCount: event.refundInstallmentCount
    }))
  };
}

export async function getAdminFinancialHistory({ actor, entryId = null, paymentReference = null }) {
  assertAdmin(actor);
  const hasEntry = Boolean(String(entryId || "").trim());
  const reference = String(paymentReference || "").trim();
  if (hasEntry === Boolean(reference)) {
    throw httpError("Provide exactly one of entryId or paymentReference.", 422, "INVALID_INPUT");
  }
  let entry = null;
  if (hasEntry) {
    if (!mongoose.isValidObjectId(entryId)) throw httpError("Invalid entry identifier.", 422, "INVALID_INPUT");
    entry = await Entry.findById(entryId).lean();
  } else {
    const payment = await Payment.findOne({ normalizedReference: reference.toLowerCase() }).lean();
    if (payment) entry = await Entry.findById(payment.entryId).lean();
  }
  if (!entry) throw httpError("No financial history found for that lookup.", 404, "NOT_FOUND");
  const [event, invoice, payments, refunds, audit] = await Promise.all([
    Event.findById(entry.eventId).select("code title format organizerId cancelledAt").lean(),
    Invoice.findOne({ entryId: entry._id }).lean(),
    Payment.find({ entryId: entry._id }).sort({ createdAt: 1 }).lean(),
    RefundInstallment.find({ entryId: entry._id }).sort({ issuedAt: 1 }).lean(),
    AuditLog.find({ "metadata.entryId": String(entry._id) }).sort({ festivalTime: 1 }).lean()
  ]);
  const organizer = event?.organizerId
    ? await User.findById(event.organizerId).select("name email").lean() : null;
  const verifiedPaisa = payments.filter(p => p.status === "verified")
    .reduce((sum, p) => sum + p.amountPaisa, 0);
  const refundsPaidPaisa = refunds.reduce((sum, r) => sum + r.amountPaisa, 0);
  return {
    entry: {
      id: String(entry._id), eventCode: entry.eventCode, format: entry.format,
      status: entry.status, sequence: entry.sequence,
      captainName: entry.originalCaptainSnapshot?.name || null,
      rosterNames: (entry.originalRoster || []).map(member => member.name)
    },
    event: event ? {
      id: String(event._id), code: event.code, title: event.title,
      format: event.format, cancelledAt: event.cancelledAt || null
    } : null,
    organizer: organizer ? { id: String(organizer._id), name: organizer.name, email: organizer.email } : null,
    invoice, payments, refunds, audit,
    summary: {
      verifiedPaisa, refundsPaidPaisa,
      refundEntitlementPaisa: invoice?.refundEntitlementPaisa || 0,
      refundsOutstandingPaisa: Math.max(0, (invoice?.refundEntitlementPaisa || 0) - refundsPaidPaisa),
      netRetainedPaisa: verifiedPaisa - refundsPaidPaisa
    }
  };
}
