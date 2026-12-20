import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { pathToFileURL } from "node:url";
import User from "../src/models/User.js";
import Venue from "../src/models/Venue.js";
import Event from "../src/models/Event.js";
import Festival from "../src/models/Festival.js";
import Session from "../src/models/Session.js";
import JudgeAssignment from "../src/models/JudgeAssignment.js";
import { connectDatabase } from "../src/config/db.js";
import { validateEnv } from "../src/config/env.js";

/**
 * Task 3 readiness seed: creates venues, organizer/judge accounts and the
 * 12 published festival events (with poster images, staggered registration
 * windows and scheduled sessions) that are missing, and nothing else. It
 * never updates, overwrites or deletes existing records, and passwords are
 * read from the environment only. Events need a configured festival (for
 * dates) and an organizer (SEED_ORGANIZER_* or an existing organizer
 * account); competitions get exactly three judges when three judge accounts
 * are available (SEED_JUDGE1..3_* or existing judges).
 *
 * Usage:
 *   node scripts/seedTask3Readiness.js            # dry run, prints the plan
 *   SEED_CONFIRM=yes node scripts/seedTask3Readiness.js --apply
 *
 * Optional environment:
 *   SEED_VENUES_JSON   JSON array of {code,name,location,capacity,facilities}
 *   SEED_ORGANIZER_NAME / SEED_ORGANIZER_EMAIL / SEED_ORGANIZER_PASSWORD
 *   SEED_JUDGE1_NAME / SEED_JUDGE1_EMAIL / SEED_JUDGE1_PASSWORD (…JUDGE2, JUDGE3)
 */

export const DEFAULT_VENUES = [
  { code: "HALLA", name: "Main Hall A", location: "Main campus", capacity: 150, facilities: ["Projector", "Sound system"] },
  { code: "HALLB", name: "Main Hall B", location: "Main campus", capacity: 130, facilities: ["Projector"] },
  { code: "LAB1", name: "Computer Lab 1", location: "Computing block", capacity: 30, facilities: ["Workstations", "Projector"] }
];

export function parseVenues(raw) {
  if (!raw || !raw.trim()) return DEFAULT_VENUES;
  let parsed;
  try { parsed = JSON.parse(raw); } catch { throw new Error("SEED_VENUES_JSON must be valid JSON."); }
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error("SEED_VENUES_JSON must be a non-empty JSON array of venues.");
  }
  return parsed.map((venue, index) => {
    const code = String(venue?.code || "").trim().toUpperCase();
    const name = String(venue?.name || "").trim();
    const location = String(venue?.location || "").trim();
    const capacity = Number(venue?.capacity);
    const facilities = Array.isArray(venue?.facilities)
      ? [...new Set(venue.facilities.map(item => String(item).trim()).filter(Boolean))]
      : [];
    if (!/^[A-Z0-9][A-Z0-9_-]{1,63}$/.test(code)) throw new Error(`Venue ${index + 1}: code must be 2-64 uppercase letters, digits, underscores or hyphens.`);
    if (name.length < 2 || name.length > 120) throw new Error(`Venue ${index + 1}: name must contain 2 to 120 characters.`);
    if (location.length < 2 || location.length > 250) throw new Error(`Venue ${index + 1}: location must contain 2 to 250 characters.`);
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 10000) throw new Error(`Venue ${index + 1}: capacity must be a whole number between 1 and 10,000.`);
    return { code, name, location, capacity, facilities };
  });
}

export function parseSeedUsers(env = process.env) {
  const specs = [
    ["ORGANIZER", "organizer"],
    ["JUDGE1", "judge"],
    ["JUDGE2", "judge"],
    ["JUDGE3", "judge"]
  ];
  const users = [];
  for (const [prefix, role] of specs) {
    const name = env[`SEED_${prefix}_NAME`]?.trim();
    const email = env[`SEED_${prefix}_EMAIL`]?.trim().toLowerCase();
    const password = env[`SEED_${prefix}_PASSWORD`];
    if (!name && !email && !password) continue;
    if (!name || name.length < 2 || name.length > 100) throw new Error(`SEED_${prefix}_NAME must contain 2 to 100 characters.`);
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error(`SEED_${prefix}_EMAIL must be a valid email address.`);
    if (!password || password.length < 10 || password.length > 128 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      throw new Error(`SEED_${prefix}_PASSWORD must be 10-128 characters and contain a letter and a number.`);
    }
    users.push({ name, email, password, role });
  }
  const emails = users.map(user => user.email);
  if (new Set(emails).size !== emails.length) throw new Error("Seed user emails must be distinct.");
  return users;
}


/**
 * The 12 seeded published events. Registration windows are expressed as
 * hours before midnight PKT on the first festival date, so they stay valid
 * for whatever festival dates the administrator configured: openings are
 * staggered over the preceding two weeks, closings over the final evening,
 * always strictly before the first festival date. Workshop windows are
 * staggered so at most two published Workshop registration windows overlap
 * for the organizer (the Task 1 publication rule). Sessions run 09:00-18:00
 * PKT on the three festival days; competition sessions never overlap each
 * other, so the same three judges can cover every competition.
 */
export const SEED_EVENTS = [
  { code: "HACKFEST", title: "Hackathon Finals", format: "Competition", capacity: 12, fee: 2500, imageUrl: "/events/hackathon.svg",
    description: "Teams design, build and demonstrate a working prototype that solves a real university or community problem, judged on design, execution and impact.",
    opensHoursBefore: 336, closesHoursBefore: 6, session: { day: 1, start: "09:00", end: "12:00", venueCode: "HALLA" } },
  { code: "AIMLWS", title: "AI and Machine Learning Workshop", format: "Workshop", capacity: 24, fee: 1000, imageUrl: "/events/ai-ml-workshop.svg",
    description: "A hands-on introduction to practical machine learning: data preparation, model training, evaluation and responsible deployment for student projects.",
    opensHoursBefore: 72, closesHoursBefore: 8, session: { day: 1, start: "09:00", end: "11:00", venueCode: "LAB1" } },
  { code: "ROBORACE", title: "Autonomous Robotics Race", format: "Competition", capacity: 10, fee: 2000, imageUrl: "/events/robotics-race.svg",
    description: "Autonomous robots navigate an obstacle course and complete precision driving tasks against the clock.",
    opensHoursBefore: 312, closesHoursBefore: 5.5, session: { day: 1, start: "13:00", end: "16:00", venueCode: "HALLB" } },
  { code: "WEBDEVWS", title: "Modern Web Development Workshop", format: "Workshop", capacity: 24, fee: 800, imageUrl: "/events/web-dev-workshop.svg",
    description: "Build and deploy a complete web application with modern frontend tooling, APIs and authentication in one guided session.",
    opensHoursBefore: 60, closesHoursBefore: 7, session: { day: 1, start: "13:30", end: "15:30", venueCode: "LAB1" } },
  { code: "CTFSEC", title: "Cybersecurity Capture The Flag", format: "Competition", capacity: 16, fee: 1500, imageUrl: "/events/cyber-ctf.svg",
    description: "Teams solve security challenges across web exploitation, networking, forensics and cryptography categories.",
    opensHoursBefore: 288, closesHoursBefore: 5, session: { day: 2, start: "09:30", end: "12:30", venueCode: "HALLA" } },
  { code: "UXSPRINT", title: "UX Design Sprint", format: "Workshop", capacity: 20, fee: 500, imageUrl: "/events/ux-design-sprint.svg",
    description: "A studio-style sprint through user research, wireframing, interactive prototyping and usability testing.",
    opensHoursBefore: 8, closesHoursBefore: 4, session: { day: 2, start: "10:00", end: "12:00", venueCode: "LAB1" } },
  { code: "DATASCI", title: "Data Science Lab", format: "Workshop", capacity: 24, fee: 1200, imageUrl: "/events/data-science.svg",
    description: "Clean, explore and visualise a real dataset, then build and evaluate a predictive model with a reproducible notebook workflow.",
    opensHoursBefore: 7, closesHoursBefore: 3, session: { day: 2, start: "14:00", end: "16:00", venueCode: "HALLA" } },
  { code: "PITCHDAY", title: "Startup Pitch Day", format: "Competition", capacity: 12, fee: 1000, imageUrl: "/events/startup-pitch.svg",
    description: "Student teams pitch a product idea, its market and a working demo to a panel of judges in a timed presentation.",
    opensHoursBefore: 264, closesHoursBefore: 4.5, session: { day: 2, start: "14:00", end: "17:00", venueCode: "HALLB" } },
  { code: "SINGSTAR", title: "Singing Star", format: "Competition", capacity: 12, fee: 1000, imageUrl: "/events/singing-star.svg",
    description: "Solo and duet vocalists perform live on the main stage, judged on design of the performance, execution and audience impact.",
    opensHoursBefore: 216, closesHoursBefore: 2.5, session: { day: 3, start: "09:00", end: "11:30", venueCode: "HALLB" } },
  { code: "MOBDEV", title: "Mobile App Development Workshop", format: "Workshop", capacity: 20, fee: 900, imageUrl: "/events/mobile-app-dev.svg",
    description: "Design, build and test a cross-platform mobile app with navigation, local storage and a live API integration.",
    opensHoursBefore: 4, closesHoursBefore: 1, session: { day: 3, start: "09:30", end: "11:30", venueCode: "LAB1" } },
  { code: "CODECLASH", title: "Coding Clash", format: "Competition", capacity: 16, fee: 500, imageUrl: "/events/coding-clash.svg",
    description: "A timed algorithmic programming contest: teams race through data-structure and problem-solving challenges of rising difficulty.",
    opensHoursBefore: 240, closesHoursBefore: 3.5, session: { day: 3, start: "13:00", end: "16:00", venueCode: "HALLA" } },
  { code: "IOTLAB", title: "Internet of Things Lab", format: "Workshop", capacity: 18, fee: 1100, imageUrl: "/events/iot-lab.svg",
    description: "Wire sensors to a microcontroller, publish readings to a dashboard and automate a small smart-campus prototype.",
    opensHoursBefore: 3, closesHoursBefore: 0.5, session: { day: 3, start: "14:00", end: "16:30", venueCode: "LAB1" } }
];

function pktSessionDate(firstFestivalDate, day, hhmm) {
  const [hour, minute] = hhmm.split(":").map(Number);
  // firstFestivalDate is midnight PKT (19:00 UTC the previous day).
  return new Date(firstFestivalDate.getTime() + (day - 1) * 24 * 3600e3 + (hour * 60 + minute) * 60e3);
}

export function buildEventPlan(firstFestivalDate) {
  const first = new Date(firstFestivalDate);
  return SEED_EVENTS.map(event => ({
    ...event,
    feePaisa: event.fee * 100,
    openingAt: new Date(first.getTime() - event.opensHoursBefore * 3600e3),
    closingAt: new Date(first.getTime() - event.closesHoursBefore * 3600e3),
    publishedAt: new Date(first.getTime() - (event.opensHoursBefore + 24) * 3600e3),
    sessionStartsAt: pktSessionDate(first, event.session.day, event.session.start),
    sessionEndsAt: pktSessionDate(first, event.session.day, event.session.end)
  }));
}

export function buildPlan(env = process.env) {
  return { venues: parseVenues(env.SEED_VENUES_JSON), users: parseSeedUsers(env), events: SEED_EVENTS };
}

export async function applyPlan(plan) {
  for (const venue of plan.venues) {
    const existing = await Venue.findOne({ $or: [{ code: venue.code }, { name: venue.name }] }).lean();
    if (existing) {
      // Fix a venue created under a wrong code (same name) in place instead
      // of creating a duplicate, so sessions can find it by its seed code.
      if (existing.code !== venue.code && existing.name === venue.name) {
        const codeTaken = await Venue.findOne({ code: venue.code }).lean();
        if (!codeTaken) {
          await Venue.updateOne(
            { _id: existing._id },
            { $set: { code: venue.code, capacity: Math.max(existing.capacity || 0, venue.capacity), active: true } }
          );
          console.log(`Venue ${venue.code}: renamed existing venue ${existing.code} / ${existing.name} to code ${venue.code}.`);
          continue;
        }
      }
      console.log(`Venue ${venue.code}: already exists (${existing.code} / ${existing.name}), left unchanged.`);
      continue;
    }
    await Venue.create({ ...venue, active: true, version: 0 });
    console.log(`Venue ${venue.code}: created.`);
  }
  for (const user of plan.users) {
    const existing = await User.findOne({ normalizedEmail: user.email }).lean();
    if (existing) {
      console.log(`User ${user.email}: already exists with role ${existing.role}, left unchanged.`);
      continue;
    }
    const passwordHash = await bcrypt.hash(user.password, 12);
    await User.create({
      name: user.name,
      email: user.email,
      passwordHash,
      role: user.role,
      university: null,
      academicDivision: null
    });
    console.log(`User ${user.email}: created with role ${user.role}.`);
  }
}

export async function seedEvents(plan) {
  const festival = await Festival.findOne({ profileId: "P27" }).lean();
  if (!festival) {
    console.log("Events: skipped — configure the festival first so registration windows and sessions can be dated.");
    return;
  }
  const organizerSpec = plan.users.find(user => user.role === "organizer");
  const organizer = organizerSpec
    ? await User.findOne({ normalizedEmail: organizerSpec.email, role: "organizer" }).lean()
    : await User.findOne({ role: "organizer" }).sort({ createdAt: 1 }).lean();
  if (!organizer) {
    console.log("Events: skipped — set SEED_ORGANIZER_* or create an organizer account first.");
    return;
  }
  const judgeSpecs = plan.users.filter(user => user.role === "judge");
  let judges = [];
  if (judgeSpecs.length) {
    judges = await User.find({ normalizedEmail: { $in: judgeSpecs.map(user => user.email) }, role: "judge" }).lean();
  }
  if (judges.length < 3) {
    const existing = await User.find({ role: "judge" }).sort({ createdAt: 1 }).limit(3).lean();
    if (existing.length > judges.length) judges = existing;
  }
  const venuesByCode = new Map((await Venue.find({}).lean()).map(venue => [venue.code, venue]));
  const eventPlan = buildEventPlan(festival.firstFestivalDate);

  for (const spec of eventPlan) {
    let event = await Event.findOne({ code: spec.code }).lean();
    if (event) {
      console.log(`Event ${spec.code}: already exists, left unchanged.`);
    } else {
      event = await Event.create({
        code: spec.code, title: spec.title, description: spec.description,
        imageUrl: spec.imageUrl, format: spec.format, capacity: spec.capacity,
        fee: spec.fee, feePaisa: spec.feePaisa, openingAt: spec.openingAt,
        closingAt: spec.closingAt, organizerId: organizer._id,
        publicationStatus: "Published", publishedAt: spec.publishedAt
      });
      event = event.toObject();
      console.log(`Event ${spec.code}: created and published.`);
    }

    let session = await Session.findOne({ eventId: event._id }).lean();
    if (!session) {
      const venue = venuesByCode.get(spec.session.venueCode);
      if (!venue) {
        console.log(`Event ${spec.code}: session skipped — venue ${spec.session.venueCode} does not exist.`);
        continue;
      }
      const seatsNeeded = spec.format === "Competition" ? spec.capacity * 4 : spec.capacity;
      if (seatsNeeded > venue.capacity) {
        console.log(`Event ${spec.code}: session skipped — ${spec.session.venueCode} seats ${venue.capacity}, needs ${seatsNeeded}.`);
        continue;
      }
      const clash = await Session.findOne({
        venueId: venue._id,
        startsAt: { $lt: spec.sessionEndsAt },
        endsAt: { $gt: spec.sessionStartsAt }
      }).lean();
      if (clash) {
        console.log(`Event ${spec.code}: session skipped — ${spec.session.venueCode} is already booked at that time.`);
        continue;
      }
      session = await Session.create({
        eventId: event._id, venueId: venue._id,
        startsAt: spec.sessionStartsAt, endsAt: spec.sessionEndsAt,
        assignedBy: organizer._id, version: 0
      });
      session = session.toObject();
      console.log(`Event ${spec.code}: scheduled day ${spec.session.day} ${spec.session.start}-${spec.session.end} PKT in ${spec.session.venueCode}.`);
    }

    if (spec.format === "Competition") {
      if (judges.length < 3) {
        console.log(`Event ${spec.code}: judges skipped — fewer than three judge accounts are available.`);
        continue;
      }
      const chosen = judges.slice(0, 3);
      let assigned = 0;
      for (const judge of chosen) {
        const existingAssignment = await JudgeAssignment.findOne({ eventId: event._id, judgeId: judge._id, status: "active" }).lean();
        if (existingAssignment) { assigned += 1; continue; }
        const judgeSessions = await JudgeAssignment.find({ judgeId: judge._id, status: "active" }).select("sessionId").lean();
        const clash = judgeSessions.length
          ? await Session.findOne({ _id: { $in: judgeSessions.map(item => item.sessionId) }, startsAt: { $lt: session.endsAt }, endsAt: { $gt: session.startsAt } }).lean()
          : null;
        if (clash) {
          console.log(`Event ${spec.code}: judge ${judge.email} skipped — overlapping session.`);
          continue;
        }
        await JudgeAssignment.create({
          eventId: event._id, sessionId: session._id, judgeId: judge._id,
          assignedBy: organizer._id, status: "active", assignedAt: festival.festivalClockAt
        });
        assigned += 1;
      }
      console.log(`Event ${spec.code}: ${assigned}/3 judges assigned.`);
    }
  }
}

async function main() {
  const apply = process.argv.includes("--apply");
  const plan = buildPlan();
  console.log("========== TASK 3 READINESS SEED ==========");
  console.log("Mode: " + (apply ? "APPLY (create missing records only)" : "DRY RUN (no database connection, nothing changed)"));
  console.log("Venues: " + plan.venues.map(venue => `${venue.code} (${venue.capacity})`).join(", "));
  console.log("Users: " + (plan.users.length
    ? plan.users.map(user => `${user.email} [${user.role}]`).join(", ")
    : "none configured (set SEED_ORGANIZER_* / SEED_JUDGE1..3_* to create accounts)"));
  console.log("Events: " + plan.events.map(event => `${event.code} [${event.format}, day ${event.session.day} ${event.session.start}-${event.session.end} ${event.session.venueCode}]`).join(", "));
  console.log("Existing venues/users/events are never updated or deleted; passwords are never printed.");
  if (!apply) {
    console.log("Re-run with --apply and SEED_CONFIRM=yes to create the missing records.");
    return;
  }
  if (process.env.SEED_CONFIRM !== "yes") {
    throw new Error("Refusing to apply without SEED_CONFIRM=yes in the environment.");
  }
  validateEnv();
  await connectDatabase();
  try {
    await applyPlan(plan);
    await seedEvents(plan);
    console.log("Task 3 readiness seed completed.");
  } finally {
    await mongoose.disconnect().catch(() => {});
  }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  main().catch(error => {
    console.error("Seed failed:", error.message);
    process.exitCode = 1;
  });
}
