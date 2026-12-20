import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";

import User from "../../src/models/User.js";
import Event from "../../src/models/Event.js";
import Festival from "../../src/models/Festival.js";
import Registration from "../../src/models/Registration.js";
import Entry from "../../src/models/Entry.js";
import Notification from "../../src/models/Notification.js";
import { withTransaction } from "../../src/services/task2/transactionService.js";
import { settleWaitingClaims } from "../../src/services/task2/settlementService.js";
import { getParticipantConfirmedCount } from "../../src/services/task2/allowanceService.js";

let replicaSet;
let organizer;

before(async () => {
  replicaSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(replicaSet.getUri());
  await Promise.all([User.init(), Event.init(), Festival.init(), Registration.init(), Entry.init(), Notification.init()]);
});

beforeEach(async () => {
  await Promise.all([
    Notification.deleteMany({}), Entry.deleteMany({}), Registration.deleteMany({}),
    Event.deleteMany({}), Festival.deleteMany({}), User.deleteMany({})
  ]);
  await Festival.create({
    profileId: "P27",
    title: "Task 2 Settlement Test Festival",
    firstFestivalDate: new Date("2027-05-08T00:00:00.000Z"),
    festivalClockAt: new Date("2027-05-08T03:00:00.000Z"),
    timezone: "Asia/Karachi"
  });

  organizer = await User.create({
    name: "Settlement Organizer", email: "settlement-organizer@example.test",
    passwordHash: "test-only-hash", role: "organizer"
  });
});

after(async () => {
  await mongoose.disconnect();
  await replicaSet?.stop();
});

async function makeParticipant(name, division) {
  const suffix = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return User.create({
    name, email: suffix + "@example.test", passwordHash: "test-only-hash",
    role: "participant", university: "Test University", academicDivision: division
  });
}

async function makeEvent({ code, fee = 100, capacity = 1 }) {
  return Event.create({
    code, title: "Test " + code, description: "Settlement test fixture.",
    format: "Workshop", capacity, fee,
    openingAt: new Date("2027-05-08T02:00:00.000Z"),
    closingAt: new Date("2027-05-08T10:00:00.000Z"),
    organizerId: organizer._id, publicationStatus: "Published",
    publishedAt: new Date("2027-05-08T01:00:00.000Z")
  });
}

async function makeWaitingEntry(event, participant, submittedAt, sequence) {
  return Entry.create({
    eventId: event._id, eventCode: event.code, format: "Workshop", teamId: null,
    memberIds: [participant._id],
    originalRoster: [{
      participantId: participant._id, name: participant.name,
      email: participant.email, division: participant.academicDivision
    }],
    originalCaptainId: participant._id,
    originalCaptainSnapshot: {
      participantId: participant._id, name: participant.name,
      email: participant.email, division: participant.academicDivision
    },
    submissionDivision: participant.academicDivision,
    divisionRankSnapshot: { B: 0, A: 1, C: 2 }[participant.academicDivision],
    submittedAt, sequence, status: "waiting", active: true
  });
}

async function addLegacyConfirmedEntries(participantId, amount) {
  for (let index = 1; index <= amount; index += 1) {
    const event = await Event.create({
      code: "OLD" + String(index).padStart(2, "0"),
      title: "Legacy " + index, description: "Read-only Task 1 allowance fixture.",
      format: "Workshop", capacity: 1, fee: 0,
      openingAt: new Date("2027-05-08T01:00:00.000Z"),
      closingAt: new Date("2027-05-08T02:00:00.000Z"),
      organizerId: organizer._id, publicationStatus: "Draft"
    });
    await Registration.create({ participantId, eventId: event._id });
  }
}

async function settle() {
  return withTransaction((session) =>
    settleWaitingClaims(session, new Date("2027-05-08T03:00:00.000Z"))
  );
}

describe("Task 2 waiting-list settlement", () => {
  it("prioritizes division B before A before C, then uses submission time and sequence", async () => {
    const event = await makeEvent({ code: "DIV001" });
    const aUser = await makeParticipant("Division A", "A");
    const b1User = await makeParticipant("Division B First", "B");
    const b2User = await makeParticipant("Division B Second", "B");
    const cUser = await makeParticipant("Division C", "C");

    const a = await makeWaitingEntry(event, aUser, new Date("2027-05-08T02:10:00.000Z"), 1);
    const b1 = await makeWaitingEntry(event, b1User, new Date("2027-05-08T02:20:00.000Z"), 2);
    const b2 = await makeWaitingEntry(event, b2User, new Date("2027-05-08T02:20:00.000Z"), 3);
    const c = await makeWaitingEntry(event, cUser, new Date("2027-05-08T02:05:00.000Z"), 4);

    const result = await settle();
    const states = await Promise.all([a, b1, b2, c].map((entry) => Entry.findById(entry._id).lean()));

    assert.equal(result.promotedEntries, 1);
    assert.equal(states[1].status, "confirmed");
    assert.ok(states[1].confirmedAt);
    assert.equal(states[0].status, "waiting");
    assert.equal(states[2].status, "waiting");
    assert.equal(states[3].status, "waiting");
    assert.equal(String(states[1]._id), String(b1._id));
    assert.equal(states[1].submittedAt.getTime(), b1.submittedAt.getTime());
  });

  it("retains a blocked claim and promotes the next eligible claim without resetting its position", async () => {
    const event = await makeEvent({ code: "BLOCK01" });
    const blocked = await makeParticipant("Blocked Division B", "B");
    const eligible = await makeParticipant("Eligible Division A", "A");
    await addLegacyConfirmedEntries(blocked._id, 5);

    const blockedEntry = await makeWaitingEntry(event, blocked, new Date("2027-05-08T02:05:00.000Z"), 1);
    const eligibleEntry = await makeWaitingEntry(event, eligible, new Date("2027-05-08T02:06:00.000Z"), 2);

    const result = await settle();
    const [blockedSaved, eligibleSaved, allowance] = await Promise.all([
      Entry.findById(blockedEntry._id), Entry.findById(eligibleEntry._id),
      getParticipantConfirmedCount(blocked._id)
    ]);

    assert.equal(result.promotedEntries, 1);
    assert.equal(blockedSaved.status, "waiting");
    assert.equal(blockedSaved.sequence, 1);
    assert.equal(blockedSaved.submittedAt.getTime(), blockedEntry.submittedAt.getTime());
    assert.equal(eligibleSaved.status, "confirmed");
    assert.equal(allowance.confirmedCount, 5);
  });

  it("settles higher-fee events first and enforces allowance across events", async () => {
    const participant = await makeParticipant("Fee Priority", "C");
    await addLegacyConfirmedEntries(participant._id, 4);
    const low = await makeEvent({ code: "ALPHA2", fee: 200 });
    const high = await makeEvent({ code: "ZETA10", fee: 900 });
    const lowEntry = await makeWaitingEntry(low, participant, new Date("2027-05-08T02:10:00.000Z"), 1);
    const highEntry = await makeWaitingEntry(high, participant, new Date("2027-05-08T02:10:00.000Z"), 1);

    const result = await settle();
    const [lowSaved, highSaved, allowance] = await Promise.all([
      Entry.findById(lowEntry._id), Entry.findById(highEntry._id),
      getParticipantConfirmedCount(participant._id)
    ]);

    assert.equal(result.promotedEntries, 1);
    assert.equal(highSaved.status, "confirmed");
    assert.equal(lowSaved.status, "waiting");
    assert.equal(allowance.confirmedCount, 5);
  });

  it("uses ascending event-code text comparison when fees tie", async () => {
    const participant = await makeParticipant("Text Tie Priority", "A");
    await addLegacyConfirmedEntries(participant._id, 4);
    const textLater = await makeEvent({ code: "A2", fee: 500 });
    const textFirst = await makeEvent({ code: "A10", fee: 500 });
    const laterEntry = await makeWaitingEntry(textLater, participant, new Date("2027-05-08T02:10:00.000Z"), 1);
    const firstEntry = await makeWaitingEntry(textFirst, participant, new Date("2027-05-08T02:10:00.000Z"), 1);

    const result = await settle();
    const [laterSaved, firstSaved] = await Promise.all([
      Entry.findById(laterEntry._id), Entry.findById(firstEntry._id)
    ]);

    assert.equal(result.promotedEntries, 1);
    assert.equal(firstSaved.status, "confirmed");
    assert.equal(laterSaved.status, "waiting");
  });
});
