import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";

import User from "../../src/models/User.js";
import Event from "../../src/models/Event.js";
import {
  allocateEventSequence,
  touchEventWrites,
  touchParticipantWrites,
  withTransaction
} from "../../src/services/task2/transactionService.js";

let replicaSet;
let participantId;
let eventId;

before(async () => {
  replicaSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(replicaSet.getUri());
  await Promise.all([User.init(), Event.init()]);
  const user = await User.create({
    name: "Transaction Participant",
    email: "transaction-participant@example.test",
    passwordHash: "test-only-hash",
    role: "participant",
    university: "Test University",
    academicDivision: "B"
  });
  const organizer = await User.create({
    name: "Transaction Organizer",
    email: "transaction-organizer@example.test",
    passwordHash: "test-only-hash",
    role: "organizer"
  });
  const event = await Event.create({
    code: "TXN001",
    title: "Transaction Test",
    description: "Replica set test fixture.",
    format: "Workshop",
    capacity: 1,
    fee: 100,
    openingAt: new Date("2027-05-08T05:00:00.000Z"),
    closingAt: new Date("2027-05-08T06:00:00.000Z"),
    organizerId: organizer._id
  });
  participantId = user._id;
  eventId = event._id;
});

after(async () => {
  await mongoose.disconnect();
  await replicaSet?.stop();
});

describe("Task 2 transaction serialization", () => {
  it("serializes concurrent writes against the same participant and event", async () => {
    await Promise.all(Array.from({ length: 8 }, () =>
      withTransaction(async (session) => {
        await touchParticipantWrites([participantId], session);
        await touchEventWrites(eventId, session);
        await allocateEventSequence(eventId, session);
      })
    ));

    const user = await User.findById(participantId).select("+task2ParticipationRevision +task2MembershipRevision");
    const event = await Event.findById(eventId).select("task2Revision task2EntrySequence");
    assert.equal(user.task2ParticipationRevision, 8);
    assert.equal(user.task2MembershipRevision, 8);
    assert.equal(event.task2EntrySequence, 8);
    assert.ok(event.task2Revision >= 8);
  });

  it("rolls back lock writes when a business operation fails", async () => {
    const before = await User.findById(participantId).select("+task2ParticipationRevision");
    await assert.rejects(withTransaction(async (session) => {
      await touchParticipantWrites([participantId], session);
      throw Object.assign(new Error("forced transaction rollback"), { statusCode: 409 });
    }), /forced transaction rollback/);
    const afterUser = await User.findById(participantId).select("+task2ParticipationRevision");
    assert.equal(afterUser.task2ParticipationRevision, before.task2ParticipationRevision);
  });
});
