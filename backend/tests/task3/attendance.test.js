import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import User from "../../src/models/User.js";
import Event from "../../src/models/Event.js";
import Festival from "../../src/models/Festival.js";
import Entry from "../../src/models/Entry.js";
import Invoice from "../../src/models/Invoice.js";
import Venue from "../../src/models/Venue.js";
import Session from "../../src/models/Session.js";
import Attendance from "../../src/models/Attendance.js";
import IdempotencyKey from "../../src/models/IdempotencyKey.js";
import { openEventAttendance, markEntryAttendance, finalizeEntryAttendance, listEventEntriesForAdmin } from "../../src/services/task3/attendanceService.js";
import { updateVenue } from "../../src/services/task3/schedulingService.js";

let repl, seq = 0, owner, admin, members = [];
const OPENING = new Date("2027-05-08T02:00:00Z");
const CLOSING = new Date("2027-05-08T06:00:00Z");
const AFTER_CLOSE = new Date("2027-05-08T06:01:00Z");
before(async () => {
  repl = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(repl.getUri());
  await Promise.all([User.init(), Event.init(), Festival.init(), Entry.init(), Invoice.init(), Venue.init(), Session.init(), Attendance.init(), IdempotencyKey.init()]);
});
beforeEach(async () => {
  await Promise.all([IdempotencyKey.deleteMany({}), Attendance.deleteMany({}), Session.deleteMany({}), Venue.deleteMany({}), Invoice.deleteMany({}), Entry.deleteMany({}), Event.deleteMany({}), Festival.deleteMany({}), User.deleteMany({})]);
  await Festival.create({ profileId: "P27", title: "Attendance festival", firstFestivalDate: new Date("2027-05-08T00:00:00Z"), festivalClockAt: AFTER_CLOSE, timezone: "Asia/Karachi" });
  owner = await makeUser("organizer");
  admin = await makeUser("admin");
  members = [await makeUser("participant"), await makeUser("participant"), await makeUser("participant"), await makeUser("participant")];
});
after(async () => { await mongoose.disconnect(); await repl?.stop(); });
async function makeUser(role) {
  seq += 1;
  return User.create({ name: role + " " + seq, email: role + seq + "@attendance.test", passwordHash: "hash", role, university: role === "participant" ? "Attendance University" : undefined, academicDivision: role === "participant" ? "A" : undefined });
}
async function fixture({ format = "Competition", count = 4, settled = true } = {}) {
  const event = await Event.create({ code: "AT" + (++seq), title: "Attendance event", description: "Attendance fixture", format, capacity: 10, fee: 10, openingAt: OPENING, closingAt: CLOSING, organizerId: owner._id, publicationStatus: "Published", publishedAt: OPENING });
  const venue = await Venue.create({ code: "AV" + seq, name: "Attendance venue", location: "Campus", capacity: 40, facilities: [] });
  const session = await Session.create({ eventId: event._id, venueId: venue._id, startsAt: new Date("2027-05-08T08:00:00Z"), endsAt: new Date("2027-05-08T09:00:00Z"), assignedBy: owner._id, version: 1 });
  const selected = members.slice(0, count);
  const roster = selected.map(user => ({ participantId: user._id, name: user.name, email: user.email, division: "A" }));
  const entry = await Entry.create({ eventId: event._id, eventCode: event.code, format, teamId: format === "Competition" ? new mongoose.Types.ObjectId() : null, memberIds: selected.map(user => user._id), originalRoster: roster, originalCaptainId: selected[0]._id, originalCaptainSnapshot: roster[0], submissionDivision: "A", divisionRankSnapshot: 1, submittedAt: OPENING, sequence: 1, status: "confirmed", active: true, confirmedAt: OPENING });
  await Invoice.create({ entryId: entry._id, eventId: event._id, memberId: selected[0]._id, basePaisa: 1000, discountPaisa: 0, totalPaisa: 1000, status: settled ? "settled" : "pending", confirmedAt: OPENING, earlyBirdEligible: false, settledAt: settled ? OPENING : null, version: 0 });
  return { event, venue, session, entry, selected };
}
const key = () => "attendance-" + (++seq);
const actor = () => owner;
async function open(f) { return openEventAttendance({ eventId: f.event._id, actor: actor(), idempotencyKey: key() }); }
async function mark(f, user, status, version) { return markEntryAttendance({ entryId: f.entry._id, actor: actor(), participantId: user._id, status, expectedVersion: version, idempotencyKey: key() }); }

describe("Task 3 Phase 4 attendance and qualification", () => {
  it("requires registration close and a scheduled session before opening", async () => {
    const f = await fixture();
    await Festival.updateOne({ profileId: "P27" }, { $set: { festivalClockAt: new Date(CLOSING.getTime() - 60000) } });
    await assert.rejects(open(f), error => error.code === "ATTENDANCE_NOT_OPEN");
    await Session.deleteOne({ _id: f.session._id });
    await Festival.updateOne({ profileId: "P27" }, { $set: { festivalClockAt: AFTER_CLOSE } });
    await assert.rejects(open(f), error => error.code === "SESSION_NOT_FOUND");
  });
  it("locks session, venue and roster snapshots when attendance opens", async () => {
    const f = await fixture();
    const result = await open(f);
    const record = await Attendance.findOne({ entryId: f.entry._id });
    assert.equal(result.created, 1);
    assert.equal(record.sessionId.toString(), f.session._id.toString());
    assert.equal(record.venueId.toString(), f.venue._id.toString());
    assert.equal(record.rosterSnapshot.length, 4);
    await Session.updateOne({ _id: f.session._id }, { $set: { startsAt: new Date("2027-05-08T09:00:00Z") } });
    assert.equal((await Attendance.findById(record._id)).sessionSnapshot.startsAt.toISOString(), f.session.startsAt.toISOString());
  });
  it("locks venue details after attendance opens", async () => {
    const f = await fixture();
    await open(f);
    await assert.rejects(updateVenue(f.venue._id, { code: f.venue.code, name: f.venue.name, location: f.venue.location, capacity: f.venue.capacity, facilities: [] }, f.venue.version), error => error.code === "ATTENDANCE_LOCKED");
  });
  it("requires every roster member to be marked before finalization", async () => {
    const f = await fixture();
    await open(f);
    await assert.rejects(finalizeEntryAttendance({ entryId: f.entry._id, actor: owner, expectedVersion: 0, idempotencyKey: key() }), error => error.code === "ATTENDANCE_INCOMPLETE");
  });
  it("rejects present marks for unsettled entries", async () => {
    const f = await fixture({ settled: false });
    await open(f);
    await assert.rejects(mark(f, f.selected[0], "present", 0), error => error.code === "UNSETTLED_ENTRY_CANNOT_BE_PRESENT");
    const absent = await mark(f, f.selected[0], "absent", 0);
    assert.equal(absent.attendance.attendanceMarks[0].status, "absent");
  });
  it("qualifies a competition only when the captain and at least 75 percent are present", async () => {
    const f = await fixture({ count: 4 });
    await open(f);
    let version = 0;
    for (const user of f.selected) {
      const result = await mark(f, user, user === f.selected[3] ? "absent" : "present", version++);
      assert.ok(result.attendance);
    }
    const finalized = await finalizeEntryAttendance({ entryId: f.entry._id, actor: owner, expectedVersion: 4, idempotencyKey: key() });
    assert.equal(finalized.attendance.requiredPresentCount, 3);
    assert.equal(finalized.attendance.presentCount, 3);
    assert.equal(finalized.attendance.qualified, true);
  });
  it("requires the captain even when 75 percent of other members are present", async () => {
    const f = await fixture({ count: 4 });
    await open(f);
    let version = 0;
    for (const user of f.selected) {
      const status = user._id.equals(f.selected[0]._id) ? "absent" : "present";
      await mark(f, user, status, version++);
    }
    const finalized = await finalizeEntryAttendance({ entryId: f.entry._id, actor: owner, expectedVersion: 4, idempotencyKey: key() });
    assert.equal(finalized.attendance.qualified, false);
    assert.match(finalized.attendance.qualificationReason, /captain/);
  });
  it("finalized attendance is immutable and workshops have no scoring fields", async () => {
    const f = await fixture({ format: "Workshop", count: 1 });
    await open(f);
    await mark(f, f.selected[0], "present", 0);
    const finalized = await finalizeEntryAttendance({ entryId: f.entry._id, actor: owner, expectedVersion: 1, idempotencyKey: key() });
    assert.equal(finalized.attendance.qualified, null);
    assert.equal(Object.hasOwn(finalized.attendance, "score"), false);
    await assert.rejects(mark(f, f.selected[0], "absent", 2), error => error.code === "ATTENDANCE_FINALIZED");
  });
  it("lists active event entries for admin attendance and withdrawal operations", async () => {
    const f = await fixture();
    const result = await listEventEntriesForAdmin({ eventId: f.event._id });
    assert.equal(result.event.code, f.event.code);
    assert.equal(result.entries.length, 1);
    assert.equal(result.entries[0].id, f.entry._id.toString());
    assert.equal(result.entries[0].status, "confirmed");
    assert.equal(result.entries[0].captainName, f.selected[0].name);
    await assert.rejects(listEventEntriesForAdmin({ eventId: new mongoose.Types.ObjectId() }), error => error.code === "NOT_FOUND");
  });
});
