import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  loginAs,
  makeEvent,
  makeUser,
  resetApiDatabase,
  startApiHarness,
  stopApiHarness
} from "./helpers/apiHarness.js";

let app;
let replicaSet;

before(async () => {
  ({ app, replicaSet } = await startApiHarness());
});

beforeEach(async () => {
  await resetApiDatabase();
});

after(async () => {
  await stopApiHarness(replicaSet);
});

describe("Role authorization and resource ownership API", () => {
  it("rejects unauthenticated access to every protected role area", async () => {
    const paths = [
      "/api/admin/dashboard",
      "/api/admin/users",
      "/api/admin/festival",
      "/api/organizer/dashboard",
      "/api/organizer/events",
      "/api/participant/dashboard",
      "/api/participant/profile",
      "/api/participant/task2/overview",
      "/api/participant/task2/teams",
      "/api/participant/task2/invitations",
      "/api/participant/task2/notifications",
      "/api/organizer/task2/events/C7NONE/entries",
      "/api/judge/me"
    ];

    for (const path of paths) {
      const response = await (await import("supertest")).default(app).get(path);
      assert.equal(response.status, 401, `${path} should require authentication.`);
    }
  });

  it("allows each role only into its own protected route group", async () => {
    const users = {
      admin: await makeUser("admin", "role-admin"),
      organizer: await makeUser("organizer", "role-organizer"),
      participant: await makeUser("participant", "role-participant"),
      judge: await makeUser("judge", "role-judge")
    };
    const sessions = {};
    for (const [role, user] of Object.entries(users)) {
      sessions[role] = await loginAs(app, user);
    }

    const endpoints = [
      { role: "admin", path: "/api/admin/dashboard" },
      { role: "organizer", path: "/api/organizer/dashboard" },
      { role: "participant", path: "/api/participant/profile" },
      { role: "judge", path: "/api/judge/me" }
    ];

    for (const [role, session] of Object.entries(sessions)) {
      for (const endpoint of endpoints) {
        const response = await session.agent.get(endpoint.path);
        assert.equal(
          response.status,
          endpoint.role === role ? 200 : 403,
          `${role} access to ${endpoint.path} returned an unexpected status.`
        );
      }
    }
  });

  it("restricts organizer event lists and dashboards to the authenticated owner", async () => {
    const ownerA = await makeUser("organizer", "owner-a");
    const ownerB = await makeUser("organizer", "owner-b");
    const eventA = await makeEvent(ownerA, { code: "C7OWNA1" });
    const eventB = await makeEvent(ownerB, { code: "C7OWNB1" });
    const ownerASession = await loginAs(app, ownerA);
    const ownerBSession = await loginAs(app, ownerB);

    const listA = await ownerASession.agent.get("/api/organizer/events").expect(200);
    assert.deepEqual(listA.body.events.map((item) => item.code), [eventA.code]);

    const dashboardA = await ownerASession.agent.get("/api/organizer/dashboard").expect(200);
    assert.deepEqual(dashboardA.body.data.events.map((item) => item.code), [eventA.code]);

    const listB = await ownerBSession.agent.get("/api/organizer/events").expect(200);
    assert.deepEqual(listB.body.events.map((item) => item.code), [eventB.code]);
  });

  it("blocks another organizer from reading or mutating an owned event without changing it", async () => {
    const ownerA = await makeUser("organizer", "requesting-owner");
    const ownerB = await makeUser("organizer", "actual-owner");
    const draft = await makeEvent(ownerB, { code: "C7DRAFTB", publicationStatus: "Draft" });
    const published = await makeEvent(ownerB, { code: "C7PUBB", publicationStatus: "Published" });
    const sessionA = await loginAs(app, ownerA);

    const read = await sessionA.agent.get(`/api/organizer/events/${draft._id}`);
    assert.equal(read.status, 403);

    const update = await sessionA.agent
      .put(`/api/organizer/events/${draft._id}`)
      .set("X-CSRF-Token", sessionA.csrfToken)
      .send({ title: "Unauthorized title change" });
    assert.equal(update.status, 404);

    const publish = await sessionA.agent
      .patch(`/api/organizer/events/${draft._id}/publish`)
      .set("X-CSRF-Token", sessionA.csrfToken)
      .send({});
    assert.equal(publish.status, 404);

    const unpublish = await sessionA.agent
      .patch(`/api/organizer/events/${published._id}/unpublish`)
      .set("X-CSRF-Token", sessionA.csrfToken)
      .send({});
    assert.equal(unpublish.status, 404);

    const savedDraft = await (await import("../src/models/Event.js")).default.findById(draft._id).lean();
    const savedPublished = await (await import("../src/models/Event.js")).default.findById(published._id).lean();
    assert.equal(savedDraft.title, draft.title);
    assert.equal(savedDraft.publicationStatus, "Draft");
    assert.equal(savedPublished.publicationStatus, "Published");
  });

  it("derives participant profile identity from the session and ignores privilege fields", async () => {
    const participantA = await makeUser("participant", "profile-a");
    const participantB = await makeUser("participant", "profile-b");
    const sessionA = await loginAs(app, participantA);

    const profile = await sessionA.agent.get("/api/participant/profile").expect(200);
    assert.equal(String(profile.body.data.id), String(participantA._id));
    assert.equal(profile.body.data.email, participantA.email);

    const update = await sessionA.agent
      .patch("/api/participant/profile")
      .set("X-CSRF-Token", sessionA.csrfToken)
      .send({
        name: "Updated Own Profile",
        university: "Updated Own University",
        email: "attacker@example.test",
        role: "admin",
        academicDivision: "C"
      })
      .expect(200);

    assert.equal(update.body.data.name, "Updated Own Profile");
    const savedA = await (await import("../src/models/User.js")).default.findById(participantA._id);
    const savedB = await (await import("../src/models/User.js")).default.findById(participantB._id);

    assert.equal(savedA.name, "Updated Own Profile");
    assert.equal(savedA.university, "Updated Own University");
    assert.equal(savedA.email, participantA.email);
    assert.equal(savedA.role, "participant");
    assert.equal(savedA.academicDivision, "B");
    assert.equal(savedB.name, participantB.name);
    assert.equal(savedB.university, participantB.university);
  });
});
