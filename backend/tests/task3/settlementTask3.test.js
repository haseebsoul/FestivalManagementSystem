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
import RefundInstallment from "../../src/models/RefundInstallment.js";
import IdempotencyKey from "../../src/models/IdempotencyKey.js";
import { withTransaction } from "../../src/services/task2/transactionService.js";
import { createRefundInstallment, listRefundDueInvoices, settleEntryWithdrawal, settleOpenEventsAfterWithdrawal } from "../../src/services/task3/settlementTask3Service.js";

let repl, serial = 0, owner, admin, participant;
const CLOCK = new Date("2027-05-08T07:00:00.000Z");
before(async () => {
  repl = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(repl.getUri());
  await Promise.all([User.init(), Event.init(), Festival.init(), Entry.init(), Invoice.init(), Payment.init(), RefundInstallment.init(), IdempotencyKey.init()]);
});
beforeEach(async () => {
  await Promise.all([IdempotencyKey.deleteMany({}), RefundInstallment.deleteMany({}), Payment.deleteMany({}), Invoice.deleteMany({}), Entry.deleteMany({}), Event.deleteMany({}), Festival.deleteMany({}), User.deleteMany({})]);
  await Festival.create({ profileId: "P27", title: "Refund test", firstFestivalDate: new Date("2027-05-08T00:00:00Z"), festivalClockAt: CLOCK, timezone: "Asia/Karachi" });
  owner = await makeUser("organizer");
  admin = await makeUser("admin");
  participant = await makeUser("participant");
});
after(async () => { await mongoose.disconnect(); await repl?.stop(); });

async function makeUser(role) {
  serial += 1;
  return User.create({ name: role + " User " + serial, email: role + serial + "@refund.test", passwordHash: "hash", role, university: role === "participant" ? "Refund University" : undefined, academicDivision: role === "participant" ? "A" : undefined });
}
async function fixture({ verified = 1001, pending = false } = {}) {
  serial += 1;
  const event = await Event.create({ code: "RF" + serial, title: "Refund Event", description: "Refund fixture", format: "Workshop", capacity: 5, fee: 11, openingAt: new Date("2027-05-08T02:00:00Z"), closingAt: new Date("2027-05-08T10:00:00Z"), organizerId: owner._id, publicationStatus: "Published", publishedAt: new Date("2027-05-08T01:00:00Z") });
  const snapshot = { participantId: participant._id, name: participant.name, email: participant.email, division: "A" };
  const entry = await Entry.create({ eventId: event._id, eventCode: event.code, format: "Workshop", teamId: null, memberIds: [participant._id], originalRoster: [snapshot], originalCaptainId: participant._id, originalCaptainSnapshot: snapshot, submissionDivision: "A", divisionRankSnapshot: 1, submittedAt: CLOCK, sequence: 1, status: "confirmed", active: true, confirmedAt: CLOCK });
  const invoice = await Invoice.create({ entryId: entry._id, eventId: event._id, memberId: participant._id, basePaisa: 1100, discountPaisa: 0, totalPaisa: 1100, status: verified ? "settled" : "pending", confirmedAt: CLOCK, earlyBirdEligible: false, settledAt: verified ? CLOCK : null, version: 0 });
  if (verified) await Payment.create({ entryId: entry._id, invoiceId: invoice._id, amountPaisa: verified, reference: "PAID-" + serial, normalizedReference: "paid-" + serial, status: "verified", submittedBy: participant._id, verifiedBy: admin._id, verifiedAt: CLOCK });
  if (pending) await Payment.create({ entryId: entry._id, invoiceId: invoice._id, amountPaisa: 1100 - verified, reference: "PENDING-" + serial, normalizedReference: "pending-" + serial, status: "pending", submittedBy: participant._id });
  return { event, entry, invoice };
}
const key = () => "refund-key-" + (++serial);
async function withdraw(entryId, withdrawalType) {
  return withTransaction(session => settleEntryWithdrawal({ entryId, withdrawalType, session, reason: "Test withdrawal" }));
}

describe("Task 3 Phase 3 refund settlement", () => {
  it("refunds 90 percent of verified voluntary payments using half-up rounding", async () => {
    const { entry } = await fixture({ verified: 1001 });
    const result = await withdraw(entry._id, "voluntary");
    assert.equal(result.entitlementPaisa, 900); // 90% of 1001 paisa = PKR 9.009, half-up to whole PKR 9
    const invoice = await Invoice.findOne({ entryId: entry._id });
    assert.equal(invoice.refundEntitlementPaisa, 900);
    assert.equal(invoice.status, "void");
  });
  it("refunds 100 percent for organizer withdrawals", async () => {
    const { entry } = await fixture({ verified: 1001 });
    assert.equal((await withdraw(entry._id, "organizer")).entitlementPaisa, 1001);
  });
  it("voids unpaid balance and pending payment on withdrawal", async () => {
    const { entry, invoice } = await fixture({ verified: 0, pending: true });
    const result = await withdraw(entry._id, "voluntary");
    assert.equal(result.entitlementPaisa, 0);
    assert.equal(result.voidedPayments, 1);
    assert.equal((await Invoice.findById(invoice._id)).status, "void");
    assert.equal((await Payment.findOne({ entryId: entry._id })).status, "void");
  });
  it("caps cumulative refund installments and enforces globally unique transaction IDs", async () => {
    const a = await fixture({ verified: 1001 });
    await withdraw(a.entry._id, "organizer");
    const invA = await Invoice.findOne({ entryId: a.entry._id });
    const first = await createRefundInstallment({ entryId: a.entry._id, adminId: admin._id, amountPaisa: 600, transactionId: "TX-REFUND-1", expectedInvoiceVersion: invA.version, idempotencyKey: key() });
    assert.equal(first.remainingRefundPaisa, 401);
    const invAfter = await Invoice.findById(invA._id);
    await assert.rejects(createRefundInstallment({ entryId: a.entry._id, adminId: admin._id, amountPaisa: 402, transactionId: "TX-REFUND-2", expectedInvoiceVersion: invAfter.version, idempotencyKey: key() }), error => error.code === "CONFLICT");
    const b = await fixture({ verified: 1001 });
    await withdraw(b.entry._id, "organizer");
    const invB = await Invoice.findOne({ entryId: b.entry._id });
    await assert.rejects(createRefundInstallment({ entryId: b.entry._id, adminId: admin._id, amountPaisa: 1, transactionId: "TX-REFUND-1", expectedInvoiceVersion: invB.version, idempotencyKey: key() }), error => error.code === "CONFLICT");
  });

  it("settles open events by fee descending and event code ascending", async () => {
    async function event(code, fee) {
      return Event.create({ code, title: code, description: "Priority event", format: "Workshop", capacity: 1, fee, openingAt: new Date("2027-05-08T02:00:00Z"), closingAt: new Date("2027-05-08T10:00:00Z"), organizerId: owner._id, publicationStatus: "Published", publishedAt: new Date("2027-05-08T01:00:00Z") });
    }
    async function waiting(eventDoc, user) {
      const snapshot = { participantId: user._id, name: user.name, email: user.email, division: "A" };
      return Entry.create({ eventId: eventDoc._id, eventCode: eventDoc.code, format: "Workshop", teamId: null, memberIds: [user._id], originalRoster: [snapshot], originalCaptainId: user._id, originalCaptainSnapshot: snapshot, submissionDivision: "A", divisionRankSnapshot: 1, submittedAt: CLOCK, sequence: 1, status: "waiting", active: true, confirmedAt: null });
    }
    const low = await event("LOWFEE", 400);
    const tieB = await event("TIEB", 600);
    const high = await event("HIGHFEE", 700);
    const tieA = await event("TIEA", 600);
    const entries = [
      await waiting(low, participant),
      await waiting(tieB, await makeUser("participant")),
      await waiting(high, await makeUser("participant")),
      await waiting(tieA, await makeUser("participant"))
    ];
    const result = await withTransaction(session => settleOpenEventsAfterWithdrawal(session, CLOCK));
    assert.deepEqual(result.promotedIds.map(String), [String(entries[2]._id), String(entries[3]._id), String(entries[1]._id), String(entries[0]._id)]);
  });

  it("keeps allowance-blocked waiting claims in place and promotes the next eligible claim", async () => {
    const blocked = participant;
    const eligible = await makeUser("participant");
    for (let index = 0; index < 5; index += 1) {
      const otherEvent = await Event.create({ code: "ALLOW" + serial + index, title: "Allowance " + index, description: "Allowance fixture", format: "Workshop", capacity: 1, fee: 100, openingAt: new Date("2027-05-08T02:00:00Z"), closingAt: new Date("2027-05-08T10:00:00Z"), organizerId: owner._id, publicationStatus: "Published", publishedAt: new Date("2027-05-08T01:00:00Z") });
      const snapshot = { participantId: blocked._id, name: blocked.name, email: blocked.email, division: "A" };
      await Entry.create({ eventId: otherEvent._id, eventCode: otherEvent.code, format: "Workshop", teamId: null, memberIds: [blocked._id], originalRoster: [snapshot], originalCaptainId: blocked._id, originalCaptainSnapshot: snapshot, submissionDivision: "A", divisionRankSnapshot: 1, submittedAt: CLOCK, sequence: 1, status: "confirmed", active: true, confirmedAt: CLOCK });
    }
    const target = await Event.create({ code: "ALLOWTARGET" + serial, title: "Allowance target", description: "Queue fixture", format: "Workshop", capacity: 1, fee: 500, openingAt: new Date("2027-05-08T02:00:00Z"), closingAt: new Date("2027-05-08T10:00:00Z"), organizerId: owner._id, publicationStatus: "Published", publishedAt: new Date("2027-05-08T01:00:00Z") });
    async function waiting(user, rank, sequence) {
      const snapshot = { participantId: user._id, name: user.name, email: user.email, division: "A" };
      return Entry.create({ eventId: target._id, eventCode: target.code, format: "Workshop", teamId: null, memberIds: [user._id], originalRoster: [snapshot], originalCaptainId: user._id, originalCaptainSnapshot: snapshot, submissionDivision: "A", divisionRankSnapshot: rank, submittedAt: new Date(CLOCK.getTime() + sequence), sequence, status: "waiting", active: true, confirmedAt: null });
    }
    const blockedClaim = await waiting(blocked, 0, 1);
    const eligibleClaim = await waiting(eligible, 1, 2);
    const result = await withTransaction(session => settleOpenEventsAfterWithdrawal(session, CLOCK));
    assert.deepEqual(result.promotedIds.map(String), [String(eligibleClaim._id)]);
    assert.equal((await Entry.findById(blockedClaim._id)).status, "waiting");
    assert.equal((await Entry.findById(eligibleClaim._id)).status, "confirmed");
  });

  it("lists only invoices with a remaining refund entitlement for administrators", async () => {
    const due = await fixture({ verified: 1001 });
    await withdraw(due.entry._id, "organizer");
    const settled = await fixture({ verified: 1001 });
    await withdraw(settled.entry._id, "organizer");
    const settledInvoice = await Invoice.findOne({ entryId: settled.entry._id });
    await createRefundInstallment({ entryId: settled.entry._id, adminId: admin._id, amountPaisa: 1001, transactionId: "TX-REFUND-FULL", expectedInvoiceVersion: settledInvoice.version, idempotencyKey: key() });
    const rows = await listRefundDueInvoices();
    assert.equal(rows.length, 1);
    assert.equal(String(rows[0].entryId._id), String(due.entry._id));
    assert.equal(rows[0].remainingRefundPaisa, 1001);
    assert.equal(rows[0].eventId.code, due.event.code);
  });
});
