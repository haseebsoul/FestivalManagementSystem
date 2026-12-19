import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import request from "supertest";

import User from "../../src/models/User.js";
import Event from "../../src/models/Event.js";
import Festival from "../../src/models/Festival.js";
import Entry from "../../src/models/Entry.js";
import Notification from "../../src/models/Notification.js";

const TEST_PASSWORD = "C4-Integration-Password-2027!";
const CLOSED_CLOCK = new Date("2027-05-08T11:00:00.000Z");

let replicaSet;
let app;
let passwordHash;
let serial = 0;

before(async () => {
  // Set environment before importing app.js and its environment configuration.
  process.env.NODE_ENV = "test";
  process.env.SESSION_SECRET =
    "C4-test-session-secret-long-enough-for-secure-tests-2027";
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
    Notification.init()
  ]);

  passwordHash = await bcrypt.hash(TEST_PASSWORD, 4);

  // createApp is constructed only after MongoDB is connected because
  // the session store uses the active Mongoose MongoDB client.
  app = createApp();
});

beforeEach(async () => {
  await Promise.all([
    Notification.deleteMany({}),
    Entry.deleteMany({}),
    Event.deleteMany({}),
    Festival.deleteMany({}),
    User.deleteMany({})
  ]);

  await Festival.create({
    profileId: "P27",
    title: "C4 Withdrawal Authorization Test",
    firstFestivalDate: new Date("2027-05-08T00:00:00.000Z"),
    festivalClockAt: CLOSED_CLOCK,
    timezone: "Asia/Karachi"
  });
});

after(async () => {
  await mongoose.disconnect();
  await replicaSet?.stop();
});

async function makeUser(role, label) {
  serial += 1;

  const email =
    label.toLowerCase().replace(/[^a-z0-9]+/g, "-") +
    "-" + serial + "@example.test";

  return User.create({
    name: label,
    email,
    passwordHash,
    role,
    university: role === "participant" ? "C4 Test University" : undefined,
    academicDivision: role === "participant" ? "A" : undefined
  });
}

async function makeEvent(owner, code) {
  return Event.create({
    code,
    title: "C4 Test Event " + code,
    description: "Event used only by the withdrawal authorization API tests.",
    format: "Workshop",
    capacity: 10,
    fee: 0,
    openingAt: new Date("2027-05-08T02:00:00.000Z"),
    closingAt: new Date("2027-05-08T10:00:00.000Z"),
    organizerId: owner._id,
    publicationStatus: "Published",
    publishedAt: new Date("2027-05-08T01:00:00.000Z")
  });
}

async function makeEntry(event, captain, status) {
  const snapshot = {
    participantId: captain._id,
    name: captain.name,
    email: captain.email,
    division: captain.academicDivision
  };

  return Entry.create({
    eventId: event._id,
    eventCode: event.code,
    format: "Workshop",
    teamId: null,
    memberIds: [captain._id],
    originalRoster: [snapshot],
    originalCaptainId: captain._id,
    originalCaptainSnapshot: snapshot,
    submissionDivision: "A",
    divisionRankSnapshot: 1,
    submittedAt: new Date("2027-05-08T03:00:00.000Z"),
    sequence: 1,
    status,
    active: status === "confirmed" || status === "waiting",
    withdrawnAt: status === "withdrawn"
      ? new Date("2027-05-08T04:00:00.000Z")
      : null,
    withdrawnBy: status === "withdrawn" ? captain._id : null,
    withdrawalReason: "Private historical withdrawal reason"
  });
}

async function createFixture(status = "withdrawn") {
  const owner = await makeUser("organizer", "C4 Event Owner");
  const captain = await makeUser("participant", "C4 Recorded Captain");
  const outsider = await makeUser("participant", "C4 Unrelated Participant");

  const event = await makeEvent(owner, "C4TEST" + String(serial).padStart(3, "0"));
  const entry = await makeEntry(event, captain, status);

  return { owner, captain, outsider, event, entry };
}

async function loginAs(user) {
  const agent = request.agent(app);

  const csrfResponse = await agent
    .get("/api/auth/csrf-token")
    .expect(200);

  assert.equal(csrfResponse.body.success, true);
  assert.equal(typeof csrfResponse.body.csrfToken, "string");

  const loginResponse = await agent
    .post("/api/auth/login")
    .set("X-CSRF-Token", csrfResponse.body.csrfToken)
    .send({
      email: user.email,
      password: TEST_PASSWORD
    })
    .expect(200);

  assert.equal(loginResponse.body.success, true);
  assert.ok(loginResponse.body.csrfToken);

  return {
    agent,
    csrfToken: loginResponse.body.csrfToken
  };
}

async function participantWithdraw(session, entryId, body = {}) {
  return session.agent
    .post("/api/participant/task2/entries/" + entryId + "/withdraw")
    .set("X-CSRF-Token", session.csrfToken)
    .send(body);
}

async function ownerWithdraw(session, eventCode, entryId, body = {}) {
  return session.agent
    .post(
      "/api/organizer/task2/events/" + eventCode +
      "/entries/" + entryId + "/withdraw"
    )
    .set("X-CSRF-Token", session.csrfToken)
    .send(body);
}

function assertNoPrivateEntryDetails(response, captain) {
  const serialized = JSON.stringify(response.body);

  assert.equal(serialized.includes(captain.name), false);
  assert.equal(serialized.includes(captain.email), false);
  assert.equal(
    serialized.includes("Private historical withdrawal reason"),
    false
  );
  assert.equal(serialized.includes("originalRoster"), false);
  assert.equal(serialized.includes("memberIds"), false);
  assert.equal(serialized.includes("withdrawalReason"), false);
}

function assertMinimalInactiveResponse(response, entry) {
  assert.equal(response.status, 200);
  assert.equal(response.body.success, true);

  assert.deepEqual(response.body.data, {
    id: String(entry._id),
    status: entry.status,
    unchanged: true
  });

  assert.deepEqual(
    Object.keys(response.body.data).sort(),
    ["id", "status", "unchanged"]
  );
}

describe("Task 2 withdrawal authorization and privacy", () => {
  it("rejects an unrelated participant attempting to repeat an expired entry withdrawal", async () => {
    const fixture = await createFixture("expired");
    const session = await loginAs(fixture.outsider);

    const response = await participantWithdraw(
      session,
      fixture.entry._id,
      { reason: "Unauthorized repeat request" }
    );

    assert.equal(response.status, 403);
    assert.match(
      response.body.message,
      /Only the workshop entrant, recorded team captain or event owner/
    );

    assertNoPrivateEntryDetails(response, fixture.captain);

    const savedEntry = await Entry.findById(fixture.entry._id).lean();

    assert.equal(savedEntry.status, "expired");
    assert.equal(savedEntry.active, false);
    assert.equal(
      savedEntry.withdrawalReason,
      "Private historical withdrawal reason"
    );

    assert.equal(
      await Notification.countDocuments({ entryId: fixture.entry._id }),
      0
    );
  });

  it("checks authorization before the closed-event withdrawal window", async () => {
    const fixture = await createFixture("confirmed");
    const session = await loginAs(fixture.outsider);

    const response = await participantWithdraw(
      session,
      fixture.entry._id,
      { reason: "Unauthorized active request" }
    );

    // The festival clock is already past closing. Unauthorized callers
    // must receive 403 rather than learning the event's withdrawal state.
    assert.equal(response.status, 403);
    assert.match(
      response.body.message,
      /Only the workshop entrant, recorded team captain or event owner/
    );

    assertNoPrivateEntryDetails(response, fixture.captain);

    const savedEntry = await Entry.findById(fixture.entry._id).lean();

    assert.equal(savedEntry.status, "confirmed");
    assert.equal(savedEntry.active, true);

    assert.equal(
      await Notification.countDocuments({ entryId: fixture.entry._id }),
      0
    );
  });

  it("returns only a minimal no-op result to the recorded captain", async () => {
    const fixture = await createFixture("withdrawn");
    const session = await loginAs(fixture.captain);

    const response = await participantWithdraw(
      session,
      fixture.entry._id
    );

    assertMinimalInactiveResponse(response, fixture.entry);
    assertNoPrivateEntryDetails(response, fixture.captain);

    assert.equal(
      await Notification.countDocuments({ entryId: fixture.entry._id }),
      0
    );

    const savedEntry = await Entry.findById(fixture.entry._id).lean();

    assert.equal(savedEntry.status, "withdrawn");
    assert.equal(savedEntry.active, false);
    assert.equal(
      savedEntry.withdrawalReason,
      "Private historical withdrawal reason"
    );
  });

  it("returns only a minimal no-op result to the actual event owner", async () => {
    const fixture = await createFixture("withdrawn");
    const session = await loginAs(fixture.owner);

    // A repeat request for an inactive entry does not need a new reason.
    const response = await ownerWithdraw(
      session,
      fixture.event.code,
      fixture.entry._id
    );

    assertMinimalInactiveResponse(response, fixture.entry);
    assertNoPrivateEntryDetails(response, fixture.captain);

    assert.equal(
      await Notification.countDocuments({ entryId: fixture.entry._id }),
      0
    );
  });

  it("does not let an organizer use their own event code to retrieve another event's inactive entry", async () => {
    const requestingOwner = await makeUser(
      "organizer",
      "C4 Requesting Event Owner"
    );

    const actualOwner = await makeUser(
      "organizer",
      "C4 Actual Event Owner"
    );

    const captain = await makeUser(
      "participant",
      "C4 Other Event Captain"
    );

    const requestingEvent = await makeEvent(
      requestingOwner,
      "C4OWN" + String(serial).padStart(3, "0")
    );

    const actualEvent = await makeEvent(
      actualOwner,
      "C4OTH" + String(serial).padStart(3, "0")
    );

    const entry = await makeEntry(actualEvent, captain, "withdrawn");
    const session = await loginAs(requestingOwner);

    // The requesting organizer owns the code in the URL, but not the
    // event referenced by the entry ID.
    const response = await ownerWithdraw(
      session,
      requestingEvent.code,
      entry._id
    );

    assert.equal(response.status, 403);
    assert.match(
      response.body.message,
      /Only the workshop entrant, recorded team captain or event owner/
    );

    assertNoPrivateEntryDetails(response, captain);

    assert.equal(
      await Notification.countDocuments({ entryId: entry._id }),
      0
    );

    const savedEntry = await Entry.findById(entry._id).lean();

    assert.equal(savedEntry.status, "withdrawn");
    assert.equal(savedEntry.active, false);
  });
});