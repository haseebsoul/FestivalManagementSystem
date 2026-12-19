import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import request from "supertest";

import User from "../../src/models/User.js";
import Event from "../../src/models/Event.js";
import Festival from "../../src/models/Festival.js";
import Entry from "../../src/models/Entry.js";
import Registration from "../../src/models/Registration.js";

let replicaSet;
let app;
let serial = 0;

const CLOCK = new Date("2027-05-08T03:00:00.000Z");

before(async () => {
  process.env.NODE_ENV = "test";
  process.env.SESSION_SECRET =
    "C5-public-api-test-secret-long-enough-for-secure-tests-2027";
  process.env.SESSION_COOKIE_SECURE = "false";
  process.env.SESSION_COOKIE_SAME_SITE = "lax";
  process.env.SESSION_MAX_AGE_MS = "3600000";
  process.env.CLIENT_ORIGIN = "http://localhost:5173";

  const { createApp } = await import("../../src/app.js");

  replicaSet = await MongoMemoryReplSet.create({
    replSet: { count: 1 }
  });

  await mongoose.connect(replicaSet.getUri());

  await Promise.all([
    User.init(),
    Event.init(),
    Festival.init(),
    Entry.init(),
    Registration.init()
  ]);

  app = createApp();
});

beforeEach(async () => {
  serial = 0;

  await Promise.all([
    Registration.deleteMany({}),
    Entry.deleteMany({}),
    Event.deleteMany({}),
    Festival.deleteMany({}),
    User.deleteMany({})
  ]);

  await Festival.create({
    profileId: "P27",
    title: "C5 Public Availability Test",
    firstFestivalDate: new Date("2027-05-08T00:00:00.000Z"),
    festivalClockAt: CLOCK,
    timezone: "Asia/Karachi"
  });
});

after(async () => {
  await mongoose.disconnect();
  await replicaSet?.stop();
});

async function makeUser(role = "participant") {
  serial += 1;

  return User.create({
    name: "C5 Test User " + serial,
    email: "c5-user-" + serial + "@example.test",
    passwordHash: "test-only-password-hash",
    role,
    university: role === "participant" ? "C5 Test University" : undefined,
    academicDivision: role === "participant" ? "A" : undefined
  });
}

async function makeEvent(owner, {
  code,
  capacity = 6,
  fee = 100,
  publicationStatus = "Published"
}) {
  return Event.create({
    code,
    title: "Public Availability " + code,
    description: "Public availability aggregation fixture.",
    format: "Workshop",
    capacity,
    fee,
    openingAt: new Date("2027-05-08T02:00:00.000Z"),
    closingAt: new Date("2027-05-08T10:00:00.000Z"),
    organizerId: owner._id,
    publicationStatus,
    publishedAt: publicationStatus === "Published"
      ? new Date("2027-05-08T01:00:00.000Z")
      : null
  });
}

async function makeEntry(event, participant, status, sequence) {
  const snapshot = {
    participantId: participant._id,
    name: participant.name,
    email: participant.email,
    division: "A"
  };

  return Entry.create({
    eventId: event._id,
    eventCode: event.code,
    format: "Workshop",
    teamId: null,
    memberIds: [participant._id],
    originalRoster: [snapshot],
    originalCaptainId: participant._id,
    originalCaptainSnapshot: snapshot,
    submissionDivision: "A",
    divisionRankSnapshot: 1,
    submittedAt: new Date(
      CLOCK.getTime() + sequence * 60 * 1000
    ),
    sequence,
    status,
    active: status === "confirmed" || status === "waiting"
  });
}

async function addLegacyRegistration(event) {
  const participant = await makeUser();
  return Registration.create({
    participantId: participant._id,
    eventId: event._id
  });
}

async function seedAvailabilityScenario() {
  const owner = await makeUser("organizer");

  const first = await makeEvent(owner, {
    code: "PUB001",
    capacity: 6,
    fee: 100
  });

  const second = await makeEvent(owner, {
    code: "PUB002",
    capacity: 2,
    fee: 500
  });

  const draft = await makeEvent(owner, {
    code: "DRAFT01",
    capacity: 5,
    fee: 50,
    publicationStatus: "Draft"
  });

  // PUB001: one legacy registration plus two active confirmed entries.
  await addLegacyRegistration(first);

  await makeEntry(first, await makeUser(), "confirmed", 1);
  await makeEntry(first, await makeUser(), "confirmed", 2);

  // An inactive record with a confirmed status must not occupy capacity.
  const inactiveConfirmed = await makeEntry(
    first,
    await makeUser(),
    "confirmed",
    3
  );

  await Entry.updateOne(
    { _id: inactiveConfirmed._id },
    { $set: { active: false } }
  );

  // Only active waiting entries contribute to queue size.
  await makeEntry(first, await makeUser(), "waiting", 4);
  await makeEntry(first, await makeUser(), "waiting", 5);

  const inactiveWaiting = await makeEntry(
    first,
    await makeUser(),
    "waiting",
    6
  );

  await Entry.updateOne(
    { _id: inactiveWaiting._id },
    { $set: { active: false } }
  );

  await makeEntry(first, await makeUser(), "withdrawn", 7);

  // PUB002: one legacy registration, one active confirmed and one waiting.
  await addLegacyRegistration(second);
  await makeEntry(second, await makeUser(), "confirmed", 1);
  await makeEntry(second, await makeUser(), "waiting", 2);

  // Draft events must never appear in public list or detail responses.
  await addLegacyRegistration(draft);
  await makeEntry(draft, await makeUser(), "confirmed", 1);

  return { owner, first, second, draft };
}

async function withAggregateCounter(operation) {
  const originalAggregate = Event.aggregate;
  let calls = 0;

  Event.aggregate = function (...args) {
    calls += 1;
    return originalAggregate.apply(this, args);
  };

  try {
    const result = await operation();
    return { result, calls };
  } finally {
    Event.aggregate = originalAggregate;
  }
}

describe("Public event availability aggregation", () => {
  it("returns legacy plus active confirmed occupancy and active waiting counts with one list aggregation", async () => {
    await seedAvailabilityScenario();

    const { result: response, calls } = await withAggregateCounter(() =>
      request(app)
        .get("/api/events?format=Workshop&state=Open&sort=fee")
        .expect(200)
    );

    assert.equal(calls, 1);
    assert.equal(response.body.success, true);

    const events = response.body.data.events;

    assert.equal(events.length, 2);
    assert.deepEqual(
      events.map((event) => event.code),
      ["PUB001", "PUB002"]
    );

    const first = events.find((event) => event.code === "PUB001");
    const second = events.find((event) => event.code === "PUB002");

    assert.deepEqual(
      {
        capacity: first.capacity,
        occupied: first.occupied,
        vacancies: first.vacancies,
        queueSize: first.queueSize
      },
      {
        capacity: 6,
        occupied: 3,
        vacancies: 3,
        queueSize: 2
      }
    );

    assert.deepEqual(
      {
        capacity: second.capacity,
        occupied: second.occupied,
        vacancies: second.vacancies,
        queueSize: second.queueSize
      },
      {
        capacity: 2,
        occupied: 2,
        vacancies: 0,
        queueSize: 1
      }
    );

    assert.equal(response.body.data.pagination.totalResults, 2);
    assert.equal(response.body.data.pagination.pageSize, 6);
  });

  it("returns public availability and organizer name in event details with one detail aggregation", async () => {
    const scenario = await seedAvailabilityScenario();

    const { result: response, calls } = await withAggregateCounter(() =>
      request(app)
        .get("/api/events/" + scenario.first.code)
        .expect(200)
    );

    assert.equal(calls, 1);
    assert.equal(response.body.success, true);

    const event = response.body.data;

    assert.equal(event.code, "PUB001");
    assert.equal(event.organizerName, scenario.owner.name);
    assert.deepEqual(
      {
        capacity: event.capacity,
        occupied: event.occupied,
        vacancies: event.vacancies,
        queueSize: event.queueSize
      },
      {
        capacity: 6,
        occupied: 3,
        vacancies: 3,
        queueSize: 2
      }
    );
  });

  it("keeps unpublished events out of public event details", async () => {
    const scenario = await seedAvailabilityScenario();

    const response = await request(app)
      .get("/api/events/" + scenario.draft.code)
      .expect(404);

    assert.equal(response.body.success, false);
    assert.equal(response.body.message, "Published event not found.");
  });
});