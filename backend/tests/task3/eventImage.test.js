import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import {
  loginAs,
  makeUser,
  resetApiDatabase,
  startApiHarness,
  stopApiHarness
} from "../helpers/apiHarness.js";

let app;
let replicaSet;

before(async () => { ({ app, replicaSet } = await startApiHarness()); });
beforeEach(async () => { await resetApiDatabase(); });
after(async () => { await stopApiHarness(replicaSet); });

const payload = {
  code: "IMGWS1",
  title: "Poster Workshop",
  description: "An event with a poster image.",
  format: "Workshop",
  capacity: 10,
  fee: 500,
  openingAt: "2027-05-08T12:00",
  closingAt: "2027-05-08T15:00"
};

describe("Event poster imageUrl", () => {
  it("stores a site-relative image, exposes it to organizer and public APIs, and clears it", async () => {
    const organizer = await makeUser("organizer", "image-owner");
    const session = await loginAs(app, organizer);

    const created = await session.agent.post("/api/organizer/events")
      .set("X-CSRF-Token", session.csrfToken)
      .send({ ...payload, imageUrl: "/events/ai-ml-workshop.svg" })
      .expect(201);
    assert.equal(created.body.event.imageUrl, "/events/ai-ml-workshop.svg");
    const eventId = created.body.event.id;

    await session.agent.patch(`/api/organizer/events/${eventId}/publish`)
      .set("X-CSRF-Token", session.csrfToken)
      .send({})
      .expect(200);

    const catalogue = await request(app).get("/api/events").expect(200);
    const listed = catalogue.body.data.events.find(event => event.code === "IMGWS1");
    assert.equal(listed.imageUrl, "/events/ai-ml-workshop.svg");

    const detail = await request(app).get("/api/events/IMGWS1").expect(200);
    assert.equal((detail.body.data.event || detail.body.data).imageUrl, "/events/ai-ml-workshop.svg");

    const cleared = await session.agent.put(`/api/organizer/events/${eventId}`)
      .set("X-CSRF-Token", session.csrfToken)
      .send({ imageUrl: null })
      .expect(200);
    assert.equal(cleared.body.event.imageUrl, null);
  });

  it("accepts https images and rejects unsafe image values", async () => {
    const organizer = await makeUser("organizer", "image-validation");
    const session = await loginAs(app, organizer);

    const https = await session.agent.post("/api/organizer/events")
      .set("X-CSRF-Token", session.csrfToken)
      .send({ ...payload, code: "IMGWS2", imageUrl: "https://example.edu/poster.png" })
      .expect(201);
    assert.equal(https.body.event.imageUrl, "https://example.edu/poster.png");

    for (const [code, imageUrl] of [
      ["IMGWS3", "http://example.edu/poster.png"],
      ["IMGWS4", "javascript:alert(1)"],
      ["IMGWS5", "//example.edu/poster.png"],
      ["IMGWS6", "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4="]
    ]) {
      await session.agent.post("/api/organizer/events")
        .set("X-CSRF-Token", session.csrfToken)
        .send({ ...payload, code, imageUrl })
        .expect(422);
    }
  });
});
