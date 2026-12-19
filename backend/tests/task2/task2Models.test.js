import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";

import Entry from "../../src/models/Entry.js";
import Team from "../../src/models/Team.js";
import Invitation from "../../src/models/Invitation.js";
import Notification from "../../src/models/Notification.js";

let replicaSet;
const ids = {
  participantA: new mongoose.Types.ObjectId(),
  participantB: new mongoose.Types.ObjectId(),
  participantC: new mongoose.Types.ObjectId(),
  eventA: new mongoose.Types.ObjectId(),
  eventB: new mongoose.Types.ObjectId()
};
function snapshot(participantId, name, email, division = "B") {
  return { participantId, name, email, division };
}
before(async () => {
  replicaSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(replicaSet.getUri());
  await Promise.all([Entry.init(), Team.init(), Invitation.init(), Notification.init()]);
});
beforeEach(async () => {
  await Promise.all([
    Notification.deleteMany({}), Invitation.deleteMany({}),
    Entry.deleteMany({}), Team.deleteMany({})
  ]);
});
after(async () => {
  await mongoose.disconnect();
  await replicaSet?.stop();
});
describe("Task 2 model indexes", () => {
  it("prevents one participant from appearing in two active entries for the same event", async () => {
    const team = await Team.create({
      eventId: ids.eventA, eventCode: "COMP01", name: "Index Fixture",
      captainId: ids.participantA,
      memberIds: [ids.participantA, ids.participantB],
      memberSnapshots: [
        snapshot(ids.participantA, "A", "a@example.test"),
        snapshot(ids.participantB, "B", "b@example.test")
      ]
    });
    const common = {
      eventId: ids.eventA, eventCode: "COMP01", format: "Competition", teamId: team._id,
      memberIds: [ids.participantA, ids.participantB],
      originalRoster: [
        snapshot(ids.participantA, "A", "a@example.test"),
        snapshot(ids.participantB, "B", "b@example.test")
      ],
      originalCaptainId: ids.participantA,
      originalCaptainSnapshot: snapshot(ids.participantA, "A", "a@example.test"),
      submissionDivision: "B", divisionRankSnapshot: 0,
      submittedAt: new Date("2027-01-01T05:00:00.000Z"), sequence: 1, status: "waiting"
    };
    await Entry.create(common);
    await assert.rejects(Entry.create({
      ...common, _id: new mongoose.Types.ObjectId(),
      memberIds: [ids.participantA, ids.participantC],
      originalRoster: [
        snapshot(ids.participantA, "A", "a@example.test"),
        snapshot(ids.participantC, "C", "c@example.test")
      ],
      sequence: 2
    }), (error) => error?.code === 11000);
  });
  it("allows the same participant to join a team in a different competition", async () => {
    const first = await Team.create({
      eventId: ids.eventA, eventCode: "COMP01", name: "North Stars",
      captainId: ids.participantA, memberIds: [ids.participantA],
      memberSnapshots: [snapshot(ids.participantA, "A", "a@example.test")]
    });
    const second = await Team.create({
      eventId: ids.eventB, eventCode: "COMP02", name: "Comets",
      captainId: ids.participantA, memberIds: [ids.participantA],
      memberSnapshots: [snapshot(ids.participantA, "A", "a@example.test")]
    });
    assert.notEqual(String(first._id), String(second._id));
  });
  it("prevents one participant captaining two teams in the same competition", async () => {
    await Team.create({
      eventId: ids.eventA, eventCode: "COMP01", name: "First Team",
      captainId: ids.participantA, memberIds: [ids.participantA],
      memberSnapshots: [snapshot(ids.participantA, "A", "a@example.test")]
    });
    await assert.rejects(Team.create({
      eventId: ids.eventA, eventCode: "COMP01", name: "Second Team",
      captainId: ids.participantA, memberIds: [ids.participantA],
      memberSnapshots: [snapshot(ids.participantA, "A", "a@example.test")]
    }), (error) => error?.code === 11000);
  });
  it("allows only one pending invitation per team and recipient", async () => {
    const team = await Team.create({
      eventId: ids.eventA, eventCode: "COMP01", name: "Invite Team",
      captainId: ids.participantA, memberIds: [ids.participantA],
      memberSnapshots: [snapshot(ids.participantA, "A", "a@example.test")]
    });
    const invitation = {
      teamId: team._id, eventId: ids.eventA, eventCode: "COMP01",
      senderId: ids.participantA, recipientId: ids.participantB,
      recipientEmail: "b@example.test", tokenHash: "first-token-hash",
      status: "pending", expiresAt: new Date("2027-01-02T05:00:00.000Z")
    };
    await Invitation.create(invitation);
    await assert.rejects(Invitation.create({ ...invitation, tokenHash: "second-token-hash" }),
      (error) => error?.code === 11000);
  });
  it("deduplicates one notice per change and recipient", async () => {
    const notice = {
      recipientId: ids.participantA, eventId: ids.eventA, eventCode: "COMP01",
      changeId: "change-001", dedupeKey: "change-001:" + String(ids.participantA),
      action: "waiting", title: "Waiting list", message: "Your entry is waiting."
    };
    await Notification.create(notice);
    await assert.rejects(Notification.create(notice), (error) => error?.code === 11000);
  });
});
