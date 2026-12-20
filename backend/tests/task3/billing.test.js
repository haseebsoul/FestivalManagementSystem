import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";

import User from "../../src/models/User.js";
import Event from "../../src/models/Event.js";
import Festival from "../../src/models/Festival.js";
import Entry from "../../src/models/Entry.js";
import Invoice from "../../src/models/Invoice.js";
import Payment from "../../src/models/Payment.js";
import IdempotencyKey from "../../src/models/IdempotencyKey.js";
import {
  backfillConfirmedInvoices,
  calculateEarlyBirdDiscount,
  calculateInvoiceAmounts,
  getEntryStatement,
  rejectPayment,
  roundHalfUpPaisa,
  roundHalfUpRatioPaisa,
  submitPayment,
  verifyPayment
} from "../../src/services/task3/billingService.js";

let repl;
let serial = 0;
let admin;
let owner;
let member;
let outsider;
const OPEN = new Date("2027-05-08T02:00:00.000Z");
const CLOSE = new Date("2027-05-08T10:00:00.000Z");
const MID = new Date("2027-05-08T06:00:00.000Z");

before(async () => {
  repl = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(repl.getUri());
  await Promise.all([
    User.init(), Event.init(), Festival.init(), Entry.init(),
    Invoice.init(), Payment.init(), IdempotencyKey.init()
  ]);
});

beforeEach(async () => {
  await Promise.all([
    IdempotencyKey.deleteMany({}), Payment.deleteMany({}), Invoice.deleteMany({}),
    Entry.deleteMany({}), Event.deleteMany({}), Festival.deleteMany({}), User.deleteMany({})
  ]);
  await Festival.create({
    profileId: "P27",
    title: "Billing test festival",
    firstFestivalDate: new Date("2027-05-08T00:00:00.000Z"),
    festivalClockAt: MID,
    timezone: "Asia/Karachi"
  });
  admin = await makeUser("admin", "Billing Admin");
  owner = await makeUser("organizer", "Billing Organizer");
  member = await makeUser("participant", "Billing Entrant");
  outsider = await makeUser("participant", "Billing Outsider");
});

after(async () => {
  await mongoose.disconnect();
  await repl?.stop();
});

async function makeUser(role, label) {
  serial += 1;
  return User.create({
    name: label,
    email: label.toLowerCase().replaceAll(" ", ".") + serial + "@example.test",
    passwordHash: "test-hash",
    role,
    university: role === "participant" ? "Test University" : undefined,
    academicDivision: role === "participant" ? "A" : undefined
  });
}

async function makeEntry({ fee = 10, confirmedAt = new Date("2027-05-08T05:00:00.000Z"), status = "confirmed", user = member } = {}) {
  const event = await Event.create({
    code: "BILL" + String(++serial).padStart(4, "0"),
    title: "Billing test event",
    description: "Event used for billing tests.",
    format: "Workshop",
    capacity: 10,
    fee,
    openingAt: OPEN,
    closingAt: CLOSE,
    organizerId: owner._id,
    publicationStatus: "Published",
    publishedAt: OPEN
  });
  const snapshot = { participantId: user._id, name: user.name, email: user.email, division: "A" };
  const entry = await Entry.create({
    eventId: event._id,
    eventCode: event.code,
    format: "Workshop",
    teamId: null,
    memberIds: [user._id],
    originalRoster: [snapshot],
    originalCaptainId: user._id,
    originalCaptainSnapshot: snapshot,
    submissionDivision: "A",
    divisionRankSnapshot: 1,
    submittedAt: confirmedAt,
    sequence: 1,
    status,
    active: status === "confirmed",
    confirmedAt: status === "confirmed" ? confirmedAt : null
  });
  return { event, entry };
}

const key = (label) => "billing-" + label + "-" + (++serial);

describe("Task 3 Phase 2 billing", () => {
  it("uses half-up rounding and applies the early-bird threshold strictly before the midpoint", () => {
    assert.equal(roundHalfUpPaisa(0.5), 1);
    assert.equal(roundHalfUpPaisa(1.5), 2);
    assert.equal(roundHalfUpPaisa(2.5), 3);
    assert.equal(roundHalfUpRatioPaisa(5, 20, 100), 1);
    assert.equal(roundHalfUpRatioPaisa(5, 90, 100), 5);
    assert.equal(roundHalfUpRatioPaisa(15, 90, 100), 14);
    const before = calculateInvoiceAmounts({ fee: 10, openingAt: OPEN, closingAt: CLOSE, confirmedAt: new Date(MID.getTime() - 1) });
    const at = calculateInvoiceAmounts({ fee: 10, openingAt: OPEN, closingAt: CLOSE, confirmedAt: MID });
    const after = calculateInvoiceAmounts({ fee: 10, openingAt: OPEN, closingAt: CLOSE, confirmedAt: new Date(MID.getTime() + 1) });
    assert.deepEqual([before.basePaisa, before.discountPaisa, before.totalPaisa, before.earlyBirdEligible], [1000, 200, 800, true]);
    assert.deepEqual([at.discountPaisa, at.totalPaisa, at.earlyBirdEligible], [0, 1000, false]);
    assert.deepEqual([after.discountPaisa, after.earlyBirdEligible], [0, false]);
  });

  it("rounds a 20 percent discount on 999 paisa to 200 paisa", () => {
    assert.equal(calculateEarlyBirdDiscount(999), 200);
    assert.equal(999 - calculateEarlyBirdDiscount(999), 799);
  });

  it("creates one invoice for a confirmed entry and auto-settles zero-fee invoices", async () => {
    const { entry } = await makeEntry({ fee: 0 });
    const result = await backfillConfirmedInvoices();
    assert.equal(result.created, 1);
    const invoice = await Invoice.findOne({ entryId: entry._id }).lean();
    assert.equal(invoice.status, "settled");
    assert.equal(invoice.totalPaisa, 0);
    assert.equal(invoice.settledAt.toISOString(), entry.confirmedAt.toISOString());
    assert.equal((await backfillConfirmedInvoices()).created, 0);
  });

  it("creates invoices for pre-existing confirmed entries during reconciliation", async () => {
    const { entry } = await makeEntry({ confirmedAt: new Date(MID.getTime()) });
    assert.equal(await Invoice.countDocuments({ entryId: entry._id }), 0);
    const result = await backfillConfirmedInvoices();
    assert.equal(result.scanned, 1);
    assert.equal(result.created, 1);
    assert.equal((await Invoice.findOne({ entryId: entry._id })).earlyBirdEligible, false);
  });

  it("allows only one pending full-balance payment per entry", async () => {
    const { entry } = await makeEntry();
    const payment = await submitPayment({
      entryId: entry._id, actorId: member._id, amountPaisa: 800,
      reference: "  REF-ONE  ", idempotencyKey: key("one")
    });
    assert.equal(payment.payment.amountPaisa, 800);
    assert.equal(payment.payment.reference, "REF-ONE");
    await assert.rejects(submitPayment({
      entryId: entry._id, actorId: member._id, amountPaisa: 800,
      reference: "REF-TWO", idempotencyKey: key("two")
    }), (error) => error.code === "CONFLICT");
  });

  it("rejects case-insensitive trimmed references globally, including references on rejected payments", async () => {
    const first = await makeEntry();
    const second = await makeEntry({ user: outsider });
    const submitted = await submitPayment({
      entryId: first.entry._id, actorId: member._id, amountPaisa: 800,
      reference: "Bank Ref 77", idempotencyKey: key("ref-a")
    });
    await rejectPayment({
      paymentId: submitted.payment._id, adminId: admin._id,
      expectedVersion: 0, rejectionReason: "Reference image is unreadable.",
      idempotencyKey: key("reject-a")
    });
    await assert.rejects(submitPayment({
      entryId: second.entry._id, actorId: outsider._id, amountPaisa: 800,
      reference: "  bank ref 77  ", idempotencyKey: key("ref-b")
    }), (error) => error.code === "CONFLICT");
    const replacement = await submitPayment({
      entryId: first.entry._id, actorId: member._id, amountPaisa: 800,
      reference: "Bank Ref 78", idempotencyKey: key("ref-c")
    });
    assert.equal(replacement.payment.status, "pending");
  });

  it("requires a rejection reason and allows a fresh replacement reference", async () => {
    const { entry } = await makeEntry();
    const submitted = await submitPayment({
      entryId: entry._id, actorId: member._id, amountPaisa: 800,
      reference: "REJECT-ME", idempotencyKey: key("submit-reject")
    });
    await assert.rejects(rejectPayment({
      paymentId: submitted.payment._id, adminId: admin._id,
      expectedVersion: 0, rejectionReason: " ", idempotencyKey: key("blank")
    }), (error) => error.statusCode === 422);
    const rejected = await rejectPayment({
      paymentId: submitted.payment._id, adminId: admin._id,
      expectedVersion: 0, rejectionReason: "Incorrect transfer amount.",
      idempotencyKey: key("reject")
    });
    assert.equal(rejected.payment.status, "rejected");
    const replacement = await submitPayment({
      entryId: entry._id, actorId: member._id, amountPaisa: 800,
      reference: "NEW-REFERENCE", idempotencyKey: key("replacement")
    });
    assert.equal(replacement.payment.status, "pending");
  });

  it("settles an invoice after verification and blocks further submissions", async () => {
    const { entry } = await makeEntry();
    const submitted = await submitPayment({
      entryId: entry._id, actorId: member._id, amountPaisa: 800,
      reference: "VERIFY-THIS", idempotencyKey: key("verify-submit")
    });
    const verified = await verifyPayment({
      paymentId: submitted.payment._id, adminId: admin._id,
      expectedVersion: 0, idempotencyKey: key("verify")
    });
    assert.equal(verified.payment.status, "verified");
    assert.equal(verified.invoice.status, "settled");
    await assert.rejects(submitPayment({
      entryId: entry._id, actorId: member._id, amountPaisa: 800,
      reference: "AFTER-SETTLEMENT", idempotencyKey: key("after")
    }), (error) => error.code === "CONFLICT");
  });

  it("returns statements to original roster members after withdrawal but denies outsiders", async () => {
    const { entry } = await makeEntry();
    await backfillConfirmedInvoices();
    await Entry.updateOne({ _id: entry._id }, { $set: { status: "withdrawn", active: false } });
    const statement = await getEntryStatement(entry._id, member._id);
    assert.equal(statement.entry.status, "withdrawn");
    assert.equal(statement.invoice.entryId.toString(), entry._id.toString());
    await assert.rejects(getEntryStatement(entry._id, outsider._id), (error) => error.code === "FORBIDDEN");
  });
});
