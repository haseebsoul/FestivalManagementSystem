import {
  after,
  before,
  beforeEach,
  describe,
  it
} from "node:test";

import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import request from "supertest";

import User from "../src/models/User.js";

const TEST_PASSWORD = "C7-A-Integration-Password-2027!";

const SESSION_NAME = "festival.c7a.test.sid";

let replicaSet;
let app;
let passwordHash;
let participantSequence = 0;

before(async () => {
  // Set test environment before importing the application configuration.
  process.env.NODE_ENV = "test";
  process.env.SESSION_SECRET =
    "C7-A-authentication-integration-test-secret-2027";
  process.env.SESSION_NAME = SESSION_NAME;
  process.env.SESSION_COOKIE_SECURE = "false";
  process.env.SESSION_COOKIE_SAME_SITE = "lax";
  process.env.SESSION_MAX_AGE_MS = "3600000";
  process.env.CLIENT_ORIGIN = "http://localhost:5173";

  const { createApp } = await import("../src/app.js");

  // Use an isolated replica set because the application uses MongoDB sessions.
  replicaSet = await MongoMemoryReplSet.create({
    replSet: { count: 1 }
  });

  await mongoose.connect(replicaSet.getUri());

  await User.init();

  passwordHash = await bcrypt.hash(TEST_PASSWORD, 4);

  // Construct the app only after MongoDB is connected.
  app = createApp();
});

beforeEach(async () => {
  await User.deleteMany({});
});

after(async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }

  await replicaSet?.stop();
});

function getSessionCookie(response) {
  const cookies = response.headers["set-cookie"] ?? [];

  const sessionCookie = cookies.find((cookie) =>
    cookie.startsWith(SESSION_NAME + "=")
  );

  return sessionCookie?.split(";")[0] ?? null;
}

async function createCsrfSession(agent = request.agent(app)) {
  const response = await agent
    .get("/api/auth/csrf-token")
    .expect(200);

  assert.equal(response.body.success, true);
  assert.match(response.body.csrfToken, /^[a-f0-9]{64}$/);

  return {
    agent,
    csrfToken: response.body.csrfToken,
    response
  };
}

async function createParticipant(
  email = `participant-${++participantSequence}@example.test`
) {
  return User.create({
    name: "C7 Authentication Participant",
    email,
    passwordHash,
    role: "participant",
    university: "C7 Test University",
    academicDivision: "B"
  });
}

function registrationPayload(overrides = {}) {
  return {
    name: " New Registration Participant ",
    email: " New.Participant@Example.Test ",
    password: TEST_PASSWORD,
    university: " C7 Test University ",
    academicDivision: "B",
    ...overrides
  };
}

function assertPublicUser(user) {
  assert.equal(typeof user.id, "string");
  assert.equal(typeof user.name, "string");
  assert.equal(typeof user.email, "string");
  assert.equal(typeof user.role, "string");

  for (const privateField of [
    "password",
    "passwordHash",
    "normalizedEmail"
  ]) {
    assert.equal(
      Object.hasOwn(user, privateField),
      false,
      `Public user response must not contain ${privateField}.`
    );
  }
}

describe("Authentication and session security API", () => {
  it("issues a CSRF token without authenticating the visitor", async () => {
    const { agent, csrfToken, response } =
      await createCsrfSession();

    assert.ok(getSessionCookie(response));

    await agent
      .get("/api/auth/me")
      .expect(401);

    // A valid CSRF token does not replace authentication.
    await agent
      .post("/api/auth/logout")
      .set("X-CSRF-Token", csrfToken)
      .send({})
      .expect(401);
  });

  it("rejects registration mutations with missing or invalid CSRF tokens", async () => {
    const agent = request.agent(app);

    const missingTokenResponse = await agent
      .post("/api/auth/register")
      .send(registrationPayload());

    assert.equal(missingTokenResponse.status, 403);

    const { csrfToken } = await createCsrfSession(agent);

    const invalidTokenResponse = await agent
      .post("/api/auth/register")
      .set("X-CSRF-Token", "invalid-csrf-token")
      .send(registrationPayload());

    assert.equal(invalidTokenResponse.status, 403);

    assert.equal(
      await User.countDocuments({}),
      0,
      "Rejected CSRF requests must not create accounts."
    );

    assert.ok(csrfToken);
  });

  it("rejects invalid registration information without creating an account", async () => {
    const { agent, csrfToken } = await createCsrfSession();

    const response = await agent
      .post("/api/auth/register")
      .set("X-CSRF-Token", csrfToken)
      .send(registrationPayload({
        email: "not-an-email",
        password: "short",
        academicDivision: "X"
      }));

    assert.equal(response.status, 422);
    assert.equal(response.body.success, false);
    assert.equal(Array.isArray(response.body.errors), true);

    const invalidFields = response.body.errors.map(
      (error) => error.field
    );

    for (const field of ["email", "password", "academicDivision"]) {
      assert.ok(
        invalidFields.includes(field),
        `Expected validation error for ${field}.`
      );
    }

    assert.equal(await User.countDocuments({}), 0);
  });

  it("registers a participant with normalized data and a hashed password", async () => {
    const { agent, csrfToken } = await createCsrfSession();

    const response = await agent
      .post("/api/auth/register")
      .set("X-CSRF-Token", csrfToken)
      .send(registrationPayload({
        // Public registration must not allow privilege escalation.
        role: "admin"
      }))
      .expect(201);

    assert.equal(response.body.success, true);
    assert.equal(
      response.body.message,
      "Participant account created successfully."
    );

    const publicUser = response.body.user;

    assertPublicUser(publicUser);

    assert.equal(publicUser.name, "New Registration Participant");
    assert.equal(publicUser.email, "new.participant@example.test");
    assert.equal(publicUser.role, "participant");
    assert.equal(publicUser.university, "C7 Test University");
    assert.equal(publicUser.academicDivision, "B");

    const savedUser = await User.findOne({
      normalizedEmail: "new.participant@example.test"
    }).select("+passwordHash +normalizedEmail");

    assert.ok(savedUser);
    assert.equal(savedUser.email, "new.participant@example.test");
    assert.equal(savedUser.normalizedEmail, "new.participant@example.test");
    assert.equal(savedUser.role, "participant");

    assert.notEqual(savedUser.passwordHash, TEST_PASSWORD);

    assert.equal(
      await bcrypt.compare(TEST_PASSWORD, savedUser.passwordHash),
      true
    );

    // Registration does not silently authenticate the new account.
    await agent
      .get("/api/auth/me")
      .expect(401);
  });

  it("rejects duplicate email addresses regardless of letter casing", async () => {
    const { agent, csrfToken } = await createCsrfSession();

    await agent
      .post("/api/auth/register")
      .set("X-CSRF-Token", csrfToken)
      .send(registrationPayload({
        email: "duplicate@example.test"
      }))
      .expect(201);

    const duplicateResponse = await agent
      .post("/api/auth/register")
      .set("X-CSRF-Token", csrfToken)
      .send(registrationPayload({
        email: "DUPLICATE@EXAMPLE.TEST"
      }));

    assert.equal(duplicateResponse.status, 409);
    assert.equal(duplicateResponse.body.success, false);
    assert.equal(
      duplicateResponse.body.message,
      "An account with this email already exists."
    );

    assert.equal(
      await User.countDocuments({
        normalizedEmail: "duplicate@example.test"
      }),
      1
    );
  });

  it("rejects invalid login information through request validation", async () => {
    const { agent, csrfToken } = await createCsrfSession();

    const response = await agent
      .post("/api/auth/login")
      .set("X-CSRF-Token", csrfToken)
      .send({
        email: "not-an-email",
        password: ""
      });

    assert.equal(response.status, 422);
    assert.equal(response.body.success, false);
    assert.ok(response.body.errors.length > 0);

    await agent
      .get("/api/auth/me")
      .expect(401);
  });

  it("authenticates with normalized email and regenerates the session", async () => {
    const participant = await createParticipant(
      "member@example.test"
    );

    const {
      agent,
      csrfToken: originalCsrfToken,
      response: csrfResponse
    } = await createCsrfSession();

    const originalCookie = getSessionCookie(csrfResponse);

    assert.ok(originalCookie);

    const loginResponse = await agent
      .post("/api/auth/login")
      .set("X-CSRF-Token", originalCsrfToken)
      .send({
        email: " MEMBER@EXAMPLE.TEST ",
        password: TEST_PASSWORD
      })
      .expect(200);

    assert.equal(loginResponse.body.success, true);
    assert.equal(
      loginResponse.body.message,
      "Signed in successfully."
    );

    assert.match(
      loginResponse.body.csrfToken,
      /^[a-f0-9]{64}$/
    );

    assert.notEqual(
      loginResponse.body.csrfToken,
      originalCsrfToken,
      "Successful login must replace the previous CSRF token."
    );

    const newCookie = getSessionCookie(loginResponse);

    assert.ok(newCookie);
    assert.notEqual(
      newCookie,
      originalCookie,
      "Successful login must regenerate the session cookie."
    );

    assertPublicUser(loginResponse.body.user);

    assert.equal(
      loginResponse.body.user.id,
      String(participant._id)
    );

    // The old CSRF token must no longer authorize mutations.
    const oldTokenResponse = await agent
      .post("/api/auth/logout")
      .set("X-CSRF-Token", originalCsrfToken)
      .send({});

    assert.equal(oldTokenResponse.status, 403);

    const currentUserResponse = await agent
      .get("/api/auth/me")
      .expect(200);

    assert.equal(currentUserResponse.body.success, true);
    assertPublicUser(currentUserResponse.body.user);

    assert.equal(
      currentUserResponse.body.user.id,
      String(participant._id)
    );

    assert.equal(
      currentUserResponse.body.user.email,
      "member@example.test"
    );
  });

  it("returns the same generic error for unknown email and incorrect password", async () => {
    await createParticipant("known@example.test");

    const { agent, csrfToken } = await createCsrfSession();

    const wrongPasswordResponse = await agent
      .post("/api/auth/login")
      .set("X-CSRF-Token", csrfToken)
      .send({
        email: "known@example.test",
        password: "Incorrect-Password-2027!"
      });

    const unknownEmailResponse = await agent
      .post("/api/auth/login")
      .set("X-CSRF-Token", csrfToken)
      .send({
        email: "unknown@example.test",
        password: TEST_PASSWORD
      });

    assert.equal(wrongPasswordResponse.status, 401);
    assert.equal(unknownEmailResponse.status, 401);

    assert.equal(
      wrongPasswordResponse.body.message,
      "Invalid email or password."
    );

    assert.equal(
      unknownEmailResponse.body.message,
      wrongPasswordResponse.body.message
    );

    await agent
      .get("/api/auth/me")
      .expect(401);
  });

  it("requires CSRF protection for logout and destroys the authenticated session", async () => {
    await createParticipant("logout@example.test");

    const {
      agent,
      csrfToken: initialCsrfToken
    } = await createCsrfSession();

    const loginResponse = await agent
      .post("/api/auth/login")
      .set("X-CSRF-Token", initialCsrfToken)
      .send({
        email: "logout@example.test",
        password: TEST_PASSWORD
      })
      .expect(200);

    const loginCsrfToken = loginResponse.body.csrfToken;

    await agent
      .get("/api/auth/me")
      .expect(200);

    // Missing CSRF token must not destroy the session.
    const rejectedLogout = await agent
      .post("/api/auth/logout")
      .send({});

    assert.equal(rejectedLogout.status, 403);

    await agent
      .get("/api/auth/me")
      .expect(200);

    const logoutResponse = await agent
      .post("/api/auth/logout")
      .set("X-CSRF-Token", loginCsrfToken)
      .send({})
      .expect(200);

    assert.equal(logoutResponse.body.success, true);
    assert.equal(
      logoutResponse.body.message,
      "Signed out successfully."
    );

    const clearedCookie = (
      logoutResponse.headers["set-cookie"] ?? []
    ).find((cookie) =>
      cookie.startsWith(SESSION_NAME + "=")
    );

    assert.ok(
      clearedCookie && /expires=/i.test(clearedCookie),
      "Logout must clear the session cookie."
    );

    await agent
      .get("/api/auth/me")
      .expect(401);
  });
});
