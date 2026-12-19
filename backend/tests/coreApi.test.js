import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import Event from "../src/models/Event.js";
import User from "../src/models/User.js";
import Registration from "../src/models/Registration.js";
import {
  loginAs,
  makeEvent,
  makeUser,
  resetApiDatabase,
  startApiHarness,
  stopApiHarness,
  TEST_PASSWORD
} from "./helpers/apiHarness.js";

let app;
let replicaSet;

before(async () => { ({ app, replicaSet } = await startApiHarness()); });
beforeEach(async () => { await resetApiDatabase(); });
after(async () => { await stopApiHarness(replicaSet); });

describe("Admin, organizer and participant core APIs", () => {
  it("filters admin user directory results and returns no credential fields", async () => {
    const admin = await makeUser("admin", "directory-admin");
    const organizer = await makeUser("organizer", "directory-organizer");
    await makeUser("judge", "directory-judge");
    await makeUser("participant", "directory-participant");
    const session = await loginAs(app, admin);

    const response = await session.agent.get("/api/admin/users?role=organizer&search=directory").expect(200);
    assert.equal(response.body.success, true);
    assert.equal(response.body.data.totalResults, 1);
    assert.equal(response.body.data.users.length, 1);
    assert.equal(response.body.data.users[0].email, organizer.email);
    assert.equal(response.body.data.users[0].role, "organizer");
    assert.equal(Object.hasOwn(response.body.data.users[0], "passwordHash"), false);
    assert.equal(Object.hasOwn(response.body.data.users[0], "normalizedEmail"), false);

    const invalidFilter = await session.agent.get("/api/admin/users?role=superuser").expect(400);
    assert.equal(invalidFilter.body.success, false);
  });

  it("allows admins to create only organizer and judge accounts with hashed passwords", async () => {
    const admin = await makeUser("admin", "managed-admin");
    const session = await loginAs(app, admin);
    const payload = {
      name: "Managed Organizer",
      email: "Managed.Organizer@Example.Test",
      password: "Managed-Account-2027!",
      role: "organizer"
    };

    const created = await session.agent.post("/api/admin/users")
      .set("X-CSRF-Token", session.csrfToken)
      .send(payload)
      .expect(201);
    assert.equal(created.body.success, true);
    assert.equal(created.body.data.role, "organizer");
    assert.equal(created.body.data.email, "managed.organizer@example.test");
    assert.equal(Object.hasOwn(created.body.data, "passwordHash"), false);

    const saved = await User.findOne({ normalizedEmail: "managed.organizer@example.test" }).select("+passwordHash");
    assert.ok(saved);
    assert.equal(await bcrypt.compare(payload.password, saved.passwordHash), true);

    const escalation = await session.agent.post("/api/admin/users")
      .set("X-CSRF-Token", session.csrfToken)
      .send({ ...payload, email: "managed-admin-escalation@example.test", role: "admin" })
      .expect(422);
    assert.equal(escalation.body.success, false);
    assert.equal(await User.countDocuments({ normalizedEmail: "managed-admin-escalation@example.test" }), 0);

    const duplicate = await session.agent.post("/api/admin/users")
      .set("X-CSRF-Token", session.csrfToken)
      .send(payload)
      .expect(409);
    assert.equal(duplicate.body.success, false);
  });

  it("creates, lists, updates, publishes and unpublishes an organizer-owned event", async () => {
    const organizer = await makeUser("organizer", "event-lifecycle");
    const session = await loginAs(app, organizer);
    const payload = {
      code: "C7LIFE01",
      title: "C7 Lifecycle Workshop",
      description: "A valid event lifecycle integration fixture.",
      format: "Workshop",
      capacity: 8,
      fee: 250,
      openingAt: "2027-05-08T12:00",
      closingAt: "2027-05-08T15:00"
    };

    const created = await session.agent.post("/api/organizer/events")
      .set("X-CSRF-Token", session.csrfToken)
      .send(payload)
      .expect(201);
    assert.equal(created.body.success, true);
    assert.equal(created.body.event.code, "C7LIFE01");
    assert.equal(String(created.body.event.organizerId), String(organizer._id));
    const eventId = created.body.event.id;

    const list = await session.agent.get("/api/organizer/events").expect(200);
    assert.equal(list.body.events.length, 1);
    assert.equal(list.body.events[0].code, "C7LIFE01");

    const updated = await session.agent.put(`/api/organizer/events/${eventId}`)
      .set("X-CSRF-Token", session.csrfToken)
      .send({ title: "C7 Updated Workshop", description: "Updated description." })
      .expect(200);
    assert.equal(updated.body.event.title, "C7 Updated Workshop");

    const published = await session.agent.patch(`/api/organizer/events/${eventId}/publish`)
      .set("X-CSRF-Token", session.csrfToken)
      .send({})
      .expect(200);
    assert.equal(published.body.event.publicationStatus, "Published");

    const unpublished = await session.agent.patch(`/api/organizer/events/${eventId}/unpublish`)
      .set("X-CSRF-Token", session.csrfToken)
      .send({})
      .expect(200);
    assert.equal(unpublished.body.event.publicationStatus, "Draft");

    const saved = await Event.findById(eventId).lean();
    assert.equal(String(saved.organizerId), String(organizer._id));
    assert.equal(saved.title, "C7 Updated Workshop");
    assert.equal(saved.publicationStatus, "Draft");
  });

  it("rejects client-supplied organizer ownership fields without creating an event", async () => {
    const organizer = await makeUser("organizer", "event-field-guard");
    const attacker = await makeUser("organizer", "event-field-target");
    const session = await loginAs(app, organizer);
    const response = await session.agent.post("/api/organizer/events")
      .set("X-CSRF-Token", session.csrfToken)
      .send({
        code: "C7INJECT1",
        title: "Injected Event",
        description: "Attempt to assign another owner.",
        format: "Workshop",
        capacity: 5,
        fee: 0,
        openingAt: "2027-05-08T12:00",
        closingAt: "2027-05-08T15:00",
        organizerId: String(attacker._id)
      })
      .expect(422);
    assert.equal(response.body.success, false);
    assert.equal(await Event.countDocuments({ code: "C7INJECT1" }), 0);
  });

  it("returns participant dashboard registrations only for the authenticated participant", async () => {
    const organizer = await makeUser("organizer", "participant-dashboard-owner");
    const first = await makeUser("participant", "dashboard-first");
    const second = await makeUser("participant", "dashboard-second");
    const event = await makeEvent(organizer, { code: "C7DASH01", format: "Workshop" });
    await Registration.create({ participantId: first._id, eventId: event._id });
    const session = await loginAs(app, first);

    const dashboard = await session.agent.get("/api/participant/dashboard").expect(200);
    assert.equal(dashboard.body.success, true);
    assert.equal(dashboard.body.data.totalRegistrations, 1);
    assert.equal(dashboard.body.data.events.length, 1);
    assert.equal(dashboard.body.data.events[0].code, event.code);
    assert.equal(await Registration.countDocuments({ participantId: second._id }), 0);
  });

  it("exposes the health endpoint without requiring a session", async () => {
    const response = await (await import("supertest")).default(app).get("/api/health").expect(200);
    assert.equal(typeof response.body, "object");
  });
});
