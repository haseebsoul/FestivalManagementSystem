import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import User from "../../src/models/User.js";
import Event from "../../src/models/Event.js";
import Festival from "../../src/models/Festival.js";
import Venue from "../../src/models/Venue.js";
import Session from "../../src/models/Session.js";
import Entry from "../../src/models/Entry.js";
import Invoice from "../../src/models/Invoice.js";
import Payment from "../../src/models/Payment.js";
import RefundInstallment from "../../src/models/RefundInstallment.js";
import AuditLog from "../../src/models/AuditLog.js";
import IdempotencyKey from "../../src/models/IdempotencyKey.js";
import { voluntaryRefundEntitlementPaisa } from "../../src/services/task3/billingService.js";
import { getAdminFinancialHistory, getFinancialReport } from "../../src/services/task3/reportService.js";
import { scheduleEvent } from "../../src/services/task3/schedulingService.js";

let repl, serial = 0, admin, organizerA, organizerB, captain;
const pkt = (h, m = 0) => new Date(Date.UTC(2027, 4, 8, h - 5, m));
before(async () => {
  repl = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(repl.getUri());
  await Promise.all([User.init(), Event.init(), Festival.init(), Venue.init(), Session.init(),
    Entry.init(), Invoice.init(), Payment.init(), RefundInstallment.init(), AuditLog.init(), IdempotencyKey.init()]);
});
beforeEach(async () => {
  await Promise.all([AuditLog.collection.deleteMany({}), RefundInstallment.deleteMany({}),
    Payment.deleteMany({}), Invoice.deleteMany({}), Entry.deleteMany({}), Session.deleteMany({}),
    Venue.deleteMany({}), Event.deleteMany({}), Festival.deleteMany({}), User.deleteMany({}),
    IdempotencyKey.deleteMany({})]);
  await Festival.create({ profileId: "P27", title: "Directive test", firstFestivalDate: new Date("2027-05-08T00:00:00Z"), festivalClockAt: pkt(8), timezone: "Asia/Karachi" });
  admin = await makeUser("admin"); organizerA = await makeUser("organizer");
  organizerB = await makeUser("organizer"); captain = await makeUser("participant");
});
after(async () => { await mongoose.disconnect(); await repl?.stop(); });
async function makeUser(role) {
  serial++;
  return User.create({ name: role + " " + serial, email: role + serial + "@directive.test",
    passwordHash: "hash", role,
    university: role === "participant" ? "Directive University" : undefined,
    academicDivision: role === "participant" ? "A" : undefined });
}
async function makeEvent(organizer, code) {
  return Event.create({ code, title: code, description: "Directive fixture", format: "Workshop",
    capacity: 5, fee: 10, openingAt: pkt(7), closingAt: pkt(17), organizerId: organizer._id,
    publicationStatus: "Published", publishedAt: pkt(6) });
}
async function makeEntry(event, status = "confirmed") {
  const snap = { participantId: captain._id, name: captain.name, email: captain.email, division: "A" };
  return Entry.create({ eventId: event._id, eventCode: event.code, format: "Workshop", teamId: null,
    memberIds: [captain._id], originalRoster: [snap], originalCaptainId: captain._id,
    originalCaptainSnapshot: snap, submissionDivision: "A", divisionRankSnapshot: 1,
    submittedAt: pkt(7, 30), sequence: ++serial, status, active: status === "confirmed",
    confirmedAt: status === "confirmed" ? pkt(7, 45) : null });
}

describe("Master directive revalidation", () => {
  it("rounds voluntary refunds half-up to whole PKR and caps at the verified total", () => {
    assert.equal(voluntaryRefundEntitlementPaisa(499), 400);
    assert.equal(voluntaryRefundEntitlementPaisa(500), 500);
    assert.equal(voluntaryRefundEntitlementPaisa(1001), 900);
    assert.equal(voluntaryRefundEntitlementPaisa(1055), 900);
    assert.equal(voluntaryRefundEntitlementPaisa(1056), 1000);
    assert.equal(voluntaryRefundEntitlementPaisa(50), 0);
    assert.equal(voluntaryRefundEntitlementPaisa(56), 56);
    assert.equal(voluntaryRefundEntitlementPaisa(0), 0);
  });

  it("filters financial reports jointly by organizer and event with outstanding and net retained", async () => {
    const eventA = await makeEvent(organizerA, "DIRA01");
    const eventB = await makeEvent(organizerB, "DIRB01");
    const entryA = await makeEntry(eventA);
    const entryB = await makeEntry(eventB);
    const invoiceA = await Invoice.create({ entryId: entryA._id, eventId: eventA._id, memberId: captain._id,
      basePaisa: 1000, discountPaisa: 0, totalPaisa: 1000, status: "void",
      refundEntitlementPaisa: 900, confirmedAt: pkt(7, 45), earlyBirdEligible: false, version: 1 });
    await Invoice.create({ entryId: entryB._id, eventId: eventB._id, memberId: captain._id,
      basePaisa: 2000, discountPaisa: 0, totalPaisa: 2000, status: "settled",
      confirmedAt: pkt(7, 45), earlyBirdEligible: false, version: 1 });
    await Payment.create({ entryId: entryA._id, invoiceId: invoiceA._id, amountPaisa: 1000,
      reference: "DIR-VERIFIED", normalizedReference: "dir-verified", status: "verified",
      submittedBy: captain._id, verifiedBy: admin._id, verifiedAt: pkt(8), version: 1 });
    await Payment.create({ entryId: entryA._id, invoiceId: invoiceA._id, amountPaisa: 500,
      reference: "DIR-REJECTED", normalizedReference: "dir-rejected", status: "rejected",
      submittedBy: captain._id, version: 1 });
    await RefundInstallment.create({ entryId: entryA._id, invoiceId: invoiceA._id, amountPaisa: 400,
      transactionId: "DIR-REFUND-1", issuedBy: admin._id, issuedAt: pkt(8) });

    const joint = await getFinancialReport({ actor: admin, organizerId: organizerA._id, eventId: eventA._id });
    assert.equal(joint.byEvent.length, 1);
    assert.equal(joint.totals.verifiedReceiptsPaisa, 1000);
    assert.equal(joint.totals.refundsPaidPaisa, 400);
    assert.equal(joint.totals.refundsOutstandingPaisa, 500);
    assert.equal(joint.totals.netRetainedPaisa, 600);
    assert.equal(joint.totals.entryCounts.confirmed, 1);
    const mismatched = await getFinancialReport({ actor: admin, organizerId: organizerB._id, eventId: eventA._id });
    assert.equal(mismatched.byEvent.length, 0);
    assert.equal(mismatched.totals.verifiedReceiptsPaisa, 0);

    const byReference = await getAdminFinancialHistory({ actor: admin, paymentReference: " dir-verified " });
    assert.equal(byReference.entry.id, String(entryA._id));
    assert.equal(byReference.summary.netRetainedPaisa, 600);
    const byEntry = await getAdminFinancialHistory({ actor: admin, entryId: entryA._id });
    assert.equal(byEntry.payments.length, 2);
    await assert.rejects(getAdminFinancialHistory({ actor: captain, entryId: entryA._id }),
      error => error.code === "FORBIDDEN");
    await assert.rejects(getAdminFinancialHistory({ actor: admin, entryId: entryA._id, paymentReference: "x" }),
      error => error.code === "INVALID_INPUT");
  });

  it("audits schedule allocation with actor, festival time and before/after", async () => {
    const event = await makeEvent(organizerA, "DIRSCH");
    const venue = await Venue.create({ code: "DIRV", name: "Directive Venue", location: "Campus", capacity: 20, facilities: [] });
    await scheduleEvent({ eventId: event._id, organizerId: organizerA._id, venueId: venue._id,
      startsAt: pkt(9), endsAt: pkt(10), expectedVersion: 0, expectedVenueVersion: 0,
      idempotencyKey: "directive-schedule-1" });
    const logs = await AuditLog.find({ action: "schedule.allocated" }).lean();
    assert.equal(logs.length, 1);
    assert.equal(String(logs[0].actorId), String(organizerA._id));
    assert.equal(logs[0].before, null);
    assert.equal(logs[0].after.venueId, String(venue._id));
    assert.equal(logs[0].metadata.eventId, String(event._id));
    assert.equal(new Date(logs[0].festivalTime).getTime(), pkt(8).getTime());
  });
});
