import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import User from "../../src/models/User.js";
import Event from "../../src/models/Event.js";
import Festival from "../../src/models/Festival.js";
import Team from "../../src/models/Team.js";
import Entry from "../../src/models/Entry.js";
import Invitation from "../../src/models/Invitation.js";
import Notification from "../../src/models/Notification.js";
import { advanceFestivalClockWithSweep } from "../../src/services/task2/clockProcessor.js";

let replicaSet;
let participantId;
let organizerId;
let eventId;
let waitingEntryId;

before(async () => {
  replicaSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(replicaSet.getUri());
  await Promise.all([User.init(), Event.init(), Festival.init(), Team.init(), Entry.init(), Invitation.init(), Notification.init()]);
  const participant = await User.create({
    name: "Clock Participant", email: "clock-participant@example.test",
    passwordHash: "test-only-hash", role: "participant",
    university: "Test University", academicDivision: "A"
  });
  const teammate = await User.create({
    name: "Clock Teammate", email: "clock-teammate@example.test",
    passwordHash: "test-only-hash", role: "participant",
    university: "Test University", academicDivision: "B"
  });
  const organizer = await User.create({
    name: "Clock Organizer", email: "clock-organizer@example.test",
    passwordHash: "test-only-hash", role: "organizer"
  });
  participantId = participant._id;
  organizerId = organizer._id;

  await Festival.create({
    profileId: "P27", title: "Clock Sweep Test",
    firstFestivalDate: new Date("2027-05-07T19:00:00.000Z"),
    festivalClockAt: new Date("2027-05-08T03:00:00.000Z"),
    timezone: "Asia/Karachi"
  });
  const event = await Event.create({
    code: "CLOSE01", title: "Closing Test", description: "Clock sweep test",
    format: "Competition", capacity: 3, fee: 100,
    openingAt: new Date("2027-05-08T02:00:00.000Z"),
    closingAt: new Date("2027-05-08T04:00:00.000Z"),
    organizerId, publicationStatus: "Published",
    publishedAt: new Date("2027-05-08T01:00:00.000Z")
  });
  eventId = event._id;
  const team = await Team.create({
    eventId, eventCode: event.code, name: "Clock Team",
    captainId: participantId, memberIds: [participantId, teammate._id],
    memberSnapshots: [
      { participantId, name: participant.name, email: participant.email, division: "A" },
      { participantId: teammate._id, name: teammate.name, email: teammate.email, division: "B" }
    ],
    locked: true
  });
  const entry = await Entry.create({
    eventId, eventCode: event.code, format: "Competition", teamId: team._id,
    memberIds: [participantId, teammate._id],
    originalRoster: [
      { participantId, name: participant.name, email: participant.email, division: "A" },
      { participantId: teammate._id, name: teammate.name, email: teammate.email, division: "B" }
    ],
    originalCaptainId: participantId,
    originalCaptainSnapshot: { participantId, name: participant.name, email: participant.email, division: "A" },
    submissionDivision: "A", divisionRankSnapshot: 1,
    submittedAt: new Date("2027-05-08T03:10:00.000Z"), sequence: 1, status: "waiting"
  });
  waitingEntryId = entry._id;
  await Team.updateOne({ _id: team._id }, { $set: { lockedByEntryId: entry._id } });
  await Invitation.create({
    teamId: team._id, eventId, eventCode: event.code,
    senderId: participantId, recipientId: organizerId,
    recipientEmail: organizer.email, tokenHash: "clock-test-invite-token",
    status: "pending", expiresAt: event.closingAt
  });
});

after(async () => {
  await mongoose.disconnect();
  await replicaSet?.stop();
});

describe("Task 2 festival-clock closing sweep", () => {
  it("expires waiting entries and invitations at crossed close and unlocks waiting teams", async () => {
    const result = await advanceFestivalClockWithSweep("2027-05-08T11:00");
    const entry = await Entry.findById(waitingEntryId).lean();
    const team = await Team.findOne({ eventId }).lean();
    const invitation = await Invitation.findOne({ eventId }).lean();
    const noticeCount = await Notification.countDocuments({ eventId });
    assert.equal(result.sweep.processedClosings.length, 1);
    assert.equal(result.sweep.expiredEntries, 1);
    assert.equal(result.sweep.expiredInvitations, 1);
    assert.equal(entry.status, "expired");
    assert.equal(entry.active, false);
    assert.equal(team.locked, false);
    assert.equal(invitation.status, "expired");
    assert.ok(noticeCount >= 3);
    assert.equal(result.timezone, "Asia/Karachi");
  });
  it("rejects a backward or equal clock advance without changing the clock", async () => {
    const beforeClock = (await Festival.findOne({ profileId: "P27" })).festivalClockAt;
    await assert.rejects(advanceFestivalClockWithSweep("2027-05-08T11:00"), /strictly forward/);
    const afterClock = (await Festival.findOne({ profileId: "P27" })).festivalClockAt;
    assert.equal(afterClock.getTime(), beforeClock.getTime());
  });
});
