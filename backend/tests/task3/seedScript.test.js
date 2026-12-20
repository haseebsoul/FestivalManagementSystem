import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildEventPlan, buildPlan, parseSeedUsers, parseVenues, SEED_EVENTS } from "../../scripts/seedTask3Readiness.js";

describe("Task 3 readiness seed plan", () => {
  it("defaults to three venues and no users without configuration", () => {
    const plan = buildPlan({});
    assert.deepEqual(plan.venues.map(venue => venue.code), ["HALLA", "HALLB", "LAB1"]);
    assert.deepEqual(plan.users, []);
  });

  it("parses custom venues and rejects invalid input", () => {
    const venues = parseVenues(JSON.stringify([
      { code: "aud1", name: "Auditorium", location: "Block A", capacity: 200, facilities: ["Stage", "Stage"] }
    ]));
    assert.equal(venues[0].code, "AUD1");
    assert.deepEqual(venues[0].facilities, ["Stage"]);
    assert.throws(() => parseVenues("not json"), /valid JSON/);
    assert.throws(() => parseVenues("[]"), /non-empty/);
    assert.throws(
      () => parseVenues(JSON.stringify([{ code: "X", name: "Hall", location: "Campus", capacity: 10 }])),
      /code must be/
    );
  });

  it("requires complete, distinct, policy-valid seed users", () => {
    const users = parseSeedUsers({
      SEED_ORGANIZER_NAME: "Seed Organizer",
      SEED_ORGANIZER_EMAIL: "Organizer@Example.edu",
      SEED_ORGANIZER_PASSWORD: "seedpass123",
      SEED_JUDGE1_NAME: "Seed Judge",
      SEED_JUDGE1_EMAIL: "judge1@example.edu",
      SEED_JUDGE1_PASSWORD: "seedpass123"
    });
    assert.deepEqual(users.map(user => user.role), ["organizer", "judge"]);
    assert.equal(users[0].email, "organizer@example.edu");
    assert.throws(
      () => parseSeedUsers({ SEED_JUDGE1_NAME: "Only Name" }),
      /SEED_JUDGE1_EMAIL/
    );
    assert.throws(
      () => parseSeedUsers({
        SEED_JUDGE1_NAME: "Judge One",
        SEED_JUDGE1_EMAIL: "same@example.edu",
        SEED_JUDGE1_PASSWORD: "seedpass123",
        SEED_JUDGE2_NAME: "Judge Two",
        SEED_JUDGE2_EMAIL: "same@example.edu",
        SEED_JUDGE2_PASSWORD: "seedpass123"
      }),
      /distinct/
    );
  });

  it("plans 12 published events with posters, staggered windows and conflict-free sessions", () => {
    assert.equal(SEED_EVENTS.length, 12);
    assert.equal(new Set(SEED_EVENTS.map(event => event.code)).size, 12);
    assert.equal(SEED_EVENTS.filter(event => event.format === "Competition").length, 6);
    assert.equal(SEED_EVENTS.filter(event => event.format === "Workshop").length, 6);
    for (const event of SEED_EVENTS) {
      assert.match(event.imageUrl, /^\/events\/[a-z0-9-]+\.svg$/);
      assert.ok(event.capacity >= 1 && event.capacity <= 24);
      assert.ok(event.fee >= 0 && event.fee <= 6000);
    }
    // First festival date: midnight PKT 9 May 2027.
    const plan = buildEventPlan(new Date("2027-05-08T19:00:00.000Z"));
    const first = new Date("2027-05-08T19:00:00.000Z").getTime();
    for (const event of plan) {
      assert.ok(event.openingAt < event.closingAt, event.code);
      assert.ok(event.closingAt.getTime() < first, event.code);
      assert.ok(event.publishedAt < event.openingAt, event.code);
      assert.equal(event.feePaisa, event.fee * 100);
      const startHour = (event.sessionStartsAt.getTime() - first) / 3600e3 % 24;
      const endHour = (event.sessionEndsAt.getTime() - first) / 3600e3 % 24;
      assert.ok(startHour >= 9 && endHour <= 18 && endHour > startHour, event.code);
    }
    // At most two published Workshop registration windows overlap.
    const workshops = plan.filter(event => event.format === "Workshop");
    for (const event of workshops) {
      // At the instant this window opens, at most one other Workshop window
      // may already be open (two overlapping published Workshops maximum).
      const concurrent = workshops.filter(other => other !== event
        && other.openingAt <= event.openingAt && other.closingAt > event.openingAt).length;
      assert.ok(concurrent <= 1, `${event.code} opens while ${concurrent} other workshops are open`);
    }
    // Venue sessions and competition (judge) sessions never overlap.
    for (let i = 0; i < plan.length; i += 1) {
      for (let j = i + 1; j < plan.length; j += 1) {
        const a = plan[i], b = plan[j];
        const overlap = a.sessionStartsAt < b.sessionEndsAt && b.sessionStartsAt < a.sessionEndsAt;
        if (overlap) {
          assert.notEqual(a.session.venueCode, b.session.venueCode, `${a.code}/${b.code} venue`);
          assert.ok(!(a.format === "Competition" && b.format === "Competition"), `${a.code}/${b.code} judges`);
        }
      }
    }
    // Registration windows are staggered, not identical.
    assert.equal(new Set(plan.map(event => event.openingAt.toISOString())).size, 12);
    assert.equal(new Set(plan.map(event => event.closingAt.toISOString())).size, 12);
  });
});
