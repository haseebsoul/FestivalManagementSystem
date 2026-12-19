import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import request from "supertest";

import User from "../../src/models/User.js";
import Event from "../../src/models/Event.js";
import Festival from "../../src/models/Festival.js";
import Registration from "../../src/models/Registration.js";
import Entry from "../../src/models/Entry.js";
import Team from "../../src/models/Team.js";
import Invitation from "../../src/models/Invitation.js";
import Notification from "../../src/models/Notification.js";

export const TEST_PASSWORD = "C7-API-Integration-Password-2027!";
export const TEST_CLOCK = new Date("2027-05-08T03:00:00.000Z");
export const FIRST_FESTIVAL_DATE = new Date("2027-05-08T19:00:00.000Z");
export const EVENT_OPENING = new Date("2027-05-08T02:00:00.000Z");
export const EVENT_CLOSING = new Date("2027-05-08T10:00:00.000Z");

const MODELS = [User, Event, Festival, Registration, Entry, Team, Invitation, Notification];
let serial = 0;

export async function startApiHarness() {
  process.env.NODE_ENV = "test";
  process.env.SESSION_SECRET = "C7-api-test-session-secret-long-enough-2027";
  process.env.SESSION_NAME = "festival.c7.api.test.sid";
  process.env.SESSION_COOKIE_SECURE = "false";
  process.env.SESSION_COOKIE_SAME_SITE = "lax";
  process.env.SESSION_MAX_AGE_MS = "3600000";
  process.env.CLIENT_ORIGIN = "http://localhost:5173";
  process.env.SMTP_HOST = "";
  process.env.SMTP_FROM = "";
  process.env.APP_BASE_URL = "";
  process.env.SMTP_USER = "";
  process.env.SMTP_PASS = "";

  const replicaSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(replicaSet.getUri());
  await Promise.all(MODELS.map((model) => model.init()));
  const { createApp } = await import("../../src/app.js");
  return { app: createApp(), replicaSet };
}

export async function stopApiHarness(replicaSet) {
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  await replicaSet?.stop();
}

export async function resetApiDatabase() {
  await Promise.all(MODELS.map((model) => model.deleteMany({})));
  serial = 0;
  return Festival.create({
    profileId: "P27",
    title: "C7 API Integration Festival",
    firstFestivalDate: FIRST_FESTIVAL_DATE,
    festivalClockAt: TEST_CLOCK,
    timezone: "Asia/Karachi"
  });
}

export async function makeUser(role = "participant", label = null) {
  serial += 1;
  const safeLabel = String(label || `${role}-${serial}`).toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const email = `c7-${safeLabel}-${serial}@example.test`;
  const passwordHash = await bcrypt.hash(TEST_PASSWORD, 4);
  return User.create({
    name: `C7 ${role} ${serial}`,
    email,
    passwordHash,
    role,
    university: role === "participant" ? "C7 Test University" : undefined,
    academicDivision: role === "participant" ? "B" : undefined
  });
}

export async function loginAs(app, user) {
  const agent = request.agent(app);
  const csrf = await agent.get("/api/auth/csrf-token").expect(200);
  const response = await agent.post("/api/auth/login")
    .set("X-CSRF-Token", csrf.body.csrfToken)
    .send({ email: user.email, password: TEST_PASSWORD })
    .expect(200);
  return { agent, csrfToken: response.body.csrfToken, user };
}

export async function makeEvent(owner, options = {}) {
  const code = options.code || `C7EV${serial}`;
  const publicationStatus = options.publicationStatus || "Published";
  return Event.create({
    code,
    title: options.title || `C7 Event ${code}`,
    description: options.description || "Isolated API integration fixture.",
    format: options.format || "Workshop",
    capacity: options.capacity ?? 6,
    fee: options.fee ?? 100,
    openingAt: options.openingAt || EVENT_OPENING,
    closingAt: options.closingAt || EVENT_CLOSING,
    organizerId: owner._id,
    publicationStatus,
    publishedAt: publicationStatus === "Published" ? (options.publishedAt || new Date("2027-05-08T01:00:00.000Z")) : null
  });
}

export async function makeTeam(event, captain, members = [captain], name = "C7 Team") {
  const snapshots = members.map((member) => ({
    participantId: member._id,
    name: member.name,
    email: member.email,
    division: member.academicDivision || "B"
  }));
  return Team.create({
    eventId: event._id,
    eventCode: event.code,
    name,
    captainId: captain._id,
    memberIds: members.map((member) => member._id),
    memberSnapshots: snapshots
  });
}

export async function makeInvitation(team, event, sender, recipient, rawToken = `c7-test-token-${crypto.randomUUID()}`) {
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const invitation = await Invitation.create({
    teamId: team._id,
    eventId: event._id,
    eventCode: event.code,
    senderId: sender._id,
    recipientId: recipient._id,
    recipientEmail: recipient.email,
    tokenHash,
    status: "pending",
    expiresAt: event.closingAt,
    emailDeliveryStatus: "not-configured"
  });
  return { invitation, rawToken, tokenHash };
}

export async function makeEntry(event, members, options = {}) {
  const captain = options.captain || members[0];
  const status = options.status || "confirmed";
  const roster = members.map((member) => ({
    participantId: member._id,
    name: member.name,
    email: member.email,
    division: member.academicDivision || "B"
  }));
  const division = captain.academicDivision || "B";
  const divisionRankSnapshot = division === "B" ? 0 : division === "A" ? 1 : 2;
  return Entry.create({
    eventId: event._id,
    eventCode: event.code,
    format: event.format,
    teamId: options.teamId || null,
    memberIds: members.map((member) => member._id),
    originalRoster: roster,
    originalCaptainId: captain._id,
    originalCaptainSnapshot: roster.find((member) => String(member.participantId) === String(captain._id)),
    submissionDivision: division,
    divisionRankSnapshot,
    submittedAt: options.submittedAt || TEST_CLOCK,
    sequence: options.sequence || 1,
    status,
    active: status === "confirmed" || status === "waiting",
    confirmedAt: status === "confirmed" ? (options.confirmedAt || TEST_CLOCK) : null,
    idempotencyKey: options.idempotencyKey || null
  });
}

export async function makeNotice(recipient, options = {}) {
  const changeId = options.changeId || `c7-change-${crypto.randomUUID()}`;
  return Notification.create({
    recipientId: recipient._id,
    eventId: options.eventId || null,
    eventCode: options.eventCode || null,
    entryId: options.entryId || null,
    teamId: options.teamId || null,
    changeId,
    dedupeKey: `${changeId}:${String(recipient._id)}`,
    action: options.action || "invited",
    title: options.title || "C7 test notification",
    message: options.message || "Notification fixture.",
    readAt: options.readAt ?? null
  });
}

export async function makeLegacyRegistration(event, participant) {
  return Registration.create({ participantId: participant._id, eventId: event._id });
}
