import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import Entry from "../src/models/Entry.js";
import Event from "../src/models/Event.js";
import Invitation from "../src/models/Invitation.js";
import Notification from "../src/models/Notification.js";
import Team from "../src/models/Team.js";
import User from "../src/models/User.js";
import {
  loginAs,
  makeEvent,
  makeInvitation,
  makeNotice,
  makeTeam,
  makeUser,
  resetApiDatabase,
  startApiHarness,
  stopApiHarness
} from "./helpers/apiHarness.js";

let app;
let replicaSet;

before(async () => { ({ app, replicaSet } = await startApiHarness()); });
beforeEach(async () => { await resetApiDatabase(); });
after(async () => { await stopApiHarness(replicaSet); });

describe("Task 2 participant and organizer workflow APIs", () => {
  it("submits an individual entry idempotently, exposes history and enforces owner withdrawal reason", async () => {
    const organizer = await makeUser("organizer", "task2-workshop-owner");
    const participant = await makeUser("participant", "task2-workshop-participant");
    const event = await makeEvent(organizer, { code: "C7WRK01", format: "Workshop", capacity: 2 });
    const participantSession = await loginAs(app, participant);
    const organizerSession = await loginAs(app, organizer);

    const first = await participantSession.agent
      .post(`/api/participant/task2/events/${event.code}/entries`)
      .set("X-CSRF-Token", participantSession.csrfToken)
      .set("Idempotency-Key", "c7-workshop-submit-001")
      .send({})
      .expect(201);

    assert.equal(first.body.success, true);
    assert.equal(first.body.data.entry.status, "confirmed");
    const entryId = String(first.body.data.entry._id);

    const replay = await participantSession.agent
      .post(`/api/participant/task2/events/${event.code}/entries`)
      .set("X-CSRF-Token", participantSession.csrfToken)
      .set("Idempotency-Key", "c7-workshop-submit-001")
      .send({})
      .expect(200);
    assert.equal(replay.body.data.idempotentReplay, true);
    assert.equal(String(replay.body.data.entry._id), entryId);
    assert.equal(await Entry.countDocuments({ eventId: event._id }), 1);
    assert.equal(await Notification.countDocuments({ entryId }), 1);

    const history = await participantSession.agent.get("/api/participant/task2/entries").expect(200);
    assert.equal(history.body.data.entries.length, 1);
    assert.equal(String(history.body.data.entries[0]._id), entryId);

    const allowance = await participantSession.agent.get("/api/participant/task2/allowance").expect(200);
    assert.equal(allowance.body.data.confirmedCount, 1);
    assert.equal(allowance.body.data.remaining, 4);

    const inspection = await organizerSession.agent
      .get(`/api/organizer/task2/events/${event.code}/entries`)
      .expect(200);
    assert.equal(inspection.body.data.occupied, 1);
    assert.equal(inspection.body.data.confirmedEntries.length, 1);

    const missingReason = await organizerSession.agent
      .post(`/api/organizer/task2/events/${event.code}/entries/${entryId}/withdraw`)
      .set("X-CSRF-Token", organizerSession.csrfToken)
      .send({})
      .expect(422);
    assert.equal(missingReason.body.success, false);
    const unchanged = await Entry.findById(entryId).lean();
    assert.equal(unchanged.status, "confirmed");
    assert.equal(unchanged.active, true);
    assert.equal(await Notification.countDocuments({ entryId }), 1);

    const withdrawn = await organizerSession.agent
      .post(`/api/organizer/task2/events/${event.code}/entries/${entryId}/withdraw`)
      .set("X-CSRF-Token", organizerSession.csrfToken)
      .send({ reason: "Organizer-approved event capacity correction." })
      .expect(200);
    assert.equal(withdrawn.body.data.unchanged, false);
    const saved = await Entry.findById(entryId).lean();
    assert.equal(saved.status, "withdrawn");
    assert.equal(saved.active, false);
    assert.equal(await Notification.countDocuments({ entryId }), 2);
  });

  it("creates captain-owned competition teams and keeps invitations hashed and recipient-bound", async () => {
    const organizer = await makeUser("organizer", "task2-team-owner");
    const captain = await makeUser("participant", "task2-team-captain");
    const recipientA = await makeUser("participant", "task2-team-recipient-a");
    const recipientB = await makeUser("participant", "task2-team-recipient-b");
    const impostor = await makeUser("participant", "task2-team-impostor");
    const event = await makeEvent(organizer, { code: "C7CMP01", format: "Competition" });

    const captainSession = await loginAs(app, captain);
    const recipientBSession = await loginAs(app, recipientB);
    const impostorSession = await loginAs(app, impostor);

    const teamResponse = await captainSession.agent
      .post("/api/participant/task2/teams")
      .set("X-CSRF-Token", captainSession.csrfToken)
      .send({ eventCode: event.code, name: "C7 API Team" })
      .expect(201);
    const teamId = String(teamResponse.body.data.id);
    assert.equal(String(teamResponse.body.data.captainId), String(captain._id));
    assert.deepEqual(teamResponse.body.data.memberIds.map(String), [String(captain._id)]);

    const createdInvite = await captainSession.agent
      .post(`/api/participant/task2/teams/${teamId}/invitations`)
      .set("X-CSRF-Token", captainSession.csrfToken)
      .send({ email: recipientA.email })
      .expect(201);
    assert.equal(createdInvite.body.data.emailDeliveryStatus, "not-configured");
    assert.equal(Object.hasOwn(createdInvite.body.data, "tokenHash"), false);

    const storedInvite = await Invitation.findById(createdInvite.body.data._id).select("+tokenHash");
    assert.ok(storedInvite);
    assert.match(storedInvite.tokenHash, /^[a-f0-9]{64}$/);

    const team = await Team.findById(teamId);
    const { invitation, rawToken } = await makeInvitation(team, event, captain, recipientB, "c7-accept-token-for-recipient-b-2027");
    const noticeCountBefore = await Notification.countDocuments({});

    const wrongRecipient = await impostorSession.agent
      .post(`/api/participant/task2/invitations/${rawToken}/accept`)
      .set("X-CSRF-Token", impostorSession.csrfToken)
      .send({})
      .expect(403);
    assert.equal(wrongRecipient.body.success, false);
    assert.equal((await Invitation.findById(invitation._id)).status, "pending");
    assert.equal((await Team.findById(teamId)).memberIds.length, 1);
    assert.equal(await Notification.countDocuments({}), noticeCountBefore);

    const accepted = await recipientBSession.agent
      .post(`/api/participant/task2/invitations/${rawToken}/accept`)
      .set("X-CSRF-Token", recipientBSession.csrfToken)
      .send({})
      .expect(200);
    assert.equal(accepted.body.data.invitation.status, "accepted");
    assert.equal(Object.hasOwn(accepted.body.data.invitation, "tokenHash"), false);

    const savedTeam = await Team.findById(teamId).lean();
    assert.equal(savedTeam.memberIds.length, 2);
    assert.ok(savedTeam.memberIds.some((id) => String(id) === String(recipientB._id)));
    assert.equal((await Invitation.findById(invitation._id)).status, "accepted");

    await recipientBSession.agent.get(`/api/participant/task2/teams/${teamId}`).expect(200);
    await impostorSession.agent.get(`/api/participant/task2/teams/${teamId}`).expect(404);

    const received = await recipientBSession.agent.get("/api/participant/task2/invitations?direction=received").expect(200);
    assert.equal(received.body.data.some((item) => String(item._id) === String(invitation._id)), true);
    assert.equal(JSON.stringify(received.body).includes("tokenHash"), false);
    assert.equal(JSON.stringify(received.body).includes(rawToken), false);
  });

  it("scopes notification listing and read mutations to the authenticated recipient", async () => {
    const first = await makeUser("participant", "notification-first");
    const second = await makeUser("participant", "notification-second");
    const firstNotice = await makeNotice(first, { changeId: "c7-notice-first" });
    const secondNotice = await makeNotice(second, { changeId: "c7-notice-second" });
    await makeNotice(first, { changeId: "c7-notice-first-extra" });
    const firstSession = await loginAs(app, first);

    const list = await firstSession.agent.get("/api/participant/task2/notifications").expect(200);
    assert.equal(list.body.data.total, 2);
    assert.equal(list.body.data.unreadCount, 2);
    assert.equal(list.body.data.items.every((item) => String(item.recipientId) === String(first._id)), true);

    const unauthorizedRead = await firstSession.agent
      .patch(`/api/participant/task2/notifications/${secondNotice._id}/read`)
      .set("X-CSRF-Token", firstSession.csrfToken)
      .send({})
      .expect(404);
    assert.equal(unauthorizedRead.body.success, false);
    assert.equal((await Notification.findById(secondNotice._id)).readAt, null);

    await firstSession.agent
      .patch(`/api/participant/task2/notifications/${firstNotice._id}/read`)
      .set("X-CSRF-Token", firstSession.csrfToken)
      .send({})
      .expect(200);

    const readAll = await firstSession.agent
      .patch("/api/participant/task2/notifications/read-all")
      .set("X-CSRF-Token", firstSession.csrfToken)
      .send({})
      .expect(200);
    assert.equal(readAll.body.data.unreadCount, 0);
    assert.equal(await Notification.countDocuments({ recipientId: first._id, readAt: null }), 0);
    assert.equal(await Notification.countDocuments({ recipientId: second._id, readAt: null }), 1);
  });

  it("returns organizer entry inspection only to the actual event owner", async () => {
    const owner = await makeUser("organizer", "task2-inspection-owner");
    const otherOwner = await makeUser("organizer", "task2-inspection-outsider");
    const participant = await makeUser("participant", "task2-inspection-participant");
    const event = await makeEvent(owner, { code: "C7INS01", format: "Workshop" });
    const ownerSession = await loginAs(app, owner);
    const otherSession = await loginAs(app, otherOwner);

    const own = await ownerSession.agent.get(`/api/organizer/task2/events/${event.code}/entries`).expect(200);
    assert.equal(own.body.data.event.code, event.code);
    assert.equal(own.body.data.capacity, event.capacity);
    assert.equal(own.body.data.occupied, 0);

    const denied = await otherSession.agent.get(`/api/organizer/task2/events/${event.code}/entries`).expect(404);
    assert.equal(denied.body.success, false);
    assert.equal(await Event.countDocuments({ organizerId: owner._id, code: event.code }), 1);
    assert.ok(participant._id);
  });
});
