import mongoose from "mongoose";
import Event from "../../models/Event.js";
import Entry from "../../models/Entry.js";
import Invoice from "../../models/Invoice.js";
import Payment from "../../models/Payment.js";
import RefundInstallment from "../../models/RefundInstallment.js";

function assertAdmin(actor) {
  if (actor?.role !== "admin") {
    const error = new Error("Financial and status reports are restricted to administrators.");
    error.statusCode = 403; error.code = "FORBIDDEN"; throw error;
  }
}
function addPaisa(target, key, amount) {
  const value = Number(amount || 0);
  if (!Number.isSafeInteger(value) || value < 0) throw new Error("A report source contains an invalid paisa amount.");
  target[key] = (target[key] || 0) + value;
}

async function collectReport() {
  const [events, invoices, payments, refunds] = await Promise.all([
    Event.find({}).select("code title cancelledAt publicationStatus").sort({ code: 1 }).lean(),
    Invoice.find({}).select("eventId entryId totalPaisa status").lean(),
    Payment.find({}).select("entryId amountPaisa status createdAt voidedAt").lean(),
    RefundInstallment.find({}).select("entryId amountPaisa issuedAt").lean()
  ]);
  const entryIds = [...new Set([...payments, ...refunds].map(item => String(item.entryId)))];
  const entries = entryIds.length ? await Entry.find({ _id: { $in: entryIds } }).select("eventId").lean() : [];
  const eventById = new Map(events.map(item => [String(item._id), item]));
  const entryEvent = new Map(entries.map(item => [String(item._id), String(item.eventId)]));
  const rows = new Map(events.map(event => [String(event._id), {
    eventId: String(event._id), code: event.code, title: event.title,
    cancelledAt: event.cancelledAt || null, publicationStatus: event.publicationStatus,
    invoicedPaisa: 0, verifiedPaisa: 0, pendingPaisa: 0, refundedPaisa: 0,
    preCancellationVerifiedPaisa: 0, preCancellationPendingPaisa: 0,
    invoiceCounts: { pending: 0, settled: 0, void: 0 },
    paymentCounts: { pending: 0, verified: 0, rejected: 0, void: 0 },
    refundInstallmentCount: 0
  }]));
  const totals = {
    invoicedPaisa: 0, verifiedPaisa: 0, pendingPaisa: 0, refundedPaisa: 0,
    preCancellationVerifiedPaisa: 0, preCancellationPendingPaisa: 0,
    invoiceCounts: { pending: 0, settled: 0, void: 0 },
    paymentCounts: { pending: 0, verified: 0, rejected: 0, void: 0 },
    refundInstallmentCount: 0
  };
  for (const invoice of invoices) {
    const row = rows.get(String(invoice.eventId));
    if (!row) continue;
    addPaisa(row, "invoicedPaisa", invoice.totalPaisa);
    addPaisa(totals, "invoicedPaisa", invoice.totalPaisa);
    row.invoiceCounts[invoice.status] = (row.invoiceCounts[invoice.status] || 0) + 1;
    totals.invoiceCounts[invoice.status] = (totals.invoiceCounts[invoice.status] || 0) + 1;
  }
  for (const payment of payments) {
    const eventId = entryEvent.get(String(payment.entryId));
    const row = rows.get(eventId);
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
    const event = eventById.get(eventId);
    if (event?.cancelledAt && payment.createdAt && payment.createdAt <= event.cancelledAt) {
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
  return { generatedAt: new Date(), currency: "PKR", unit: "paisa", totals, byEvent: [...rows.values()] };
}

export async function getFinancialReport({ actor }) {
  assertAdmin(actor);
  return collectReport();
}

export async function getStatusReport({ actor }) {
  assertAdmin(actor);
  const report = await collectReport();
  return {
    generatedAt: report.generatedAt,
    totals: { invoiceCounts: report.totals.invoiceCounts, paymentCounts: report.totals.paymentCounts, refundInstallmentCount: report.totals.refundInstallmentCount },
    byEvent: report.byEvent.map(event => ({
      eventId: event.eventId, code: event.code, title: event.title, cancelledAt: event.cancelledAt,
      publicationStatus: event.publicationStatus, invoiceCounts: event.invoiceCounts,
      paymentCounts: event.paymentCounts, refundInstallmentCount: event.refundInstallmentCount
    }))
  };
}
