import mongoose from "mongoose";
import { env } from "../src/config/env.js";
import Entry from "../src/models/Entry.js";
import Team from "../src/models/Team.js";
import Invitation from "../src/models/Invitation.js";
import Notification from "../src/models/Notification.js";
import Registration from "../src/models/Registration.js";

const APPLY = process.argv.includes("--apply-local");
const INSPECT_LOCAL = process.argv.includes("--inspect-local");
const DRY_RUN = !APPLY;

function isLoopbackMongoUri(value) {
  if (!value || !value.startsWith("mongodb://")) return false;
  let parsed;
  try { parsed = new URL(value); } catch { return false; }
  const hostname = parsed.hostname.toLowerCase();
  const hosts = parsed.host.toLowerCase();
  const databaseName = decodeURIComponent(parsed.pathname.replace(/^\/+/, "").split("/")[0] || "");
  return (hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]")
    && !/atlas|production|prod/i.test(hosts)
    && !/atlas|production|prod/i.test(databaseName);
}

function assertSafeTarget() {
  if (env.NODE_ENV === "production") throw new Error("Refusing to run Task 2 migration when NODE_ENV=production.");
  if (!isLoopbackMongoUri(env.MONGODB_URI)) {
    throw new Error("Task 2 migration requires a local mongodb:// loopback URI. Atlas, mongodb+srv and remote hosts are never accepted.");
  }
}

function printPlan() {
  console.log("========== TASK 2 MIGRATION PLAN ==========");
  console.log("Mode: " + (DRY_RUN ? "DRY RUN (read-only)" : "APPLY LOCAL INDEXES"));
  console.log("Target policy: local loopback MongoDB only; live Atlas is forbidden.");
  console.log("Legacy Registration: read-only; no documents are transformed or deleted.");
  for (const model of [Entry, Team, Invitation, Notification]) {
    console.log(model.collection.collectionName + ": create " + model.schema.indexes().length + " declared indexes");
  }
}

async function inspectCounts() {
  const [legacy, entries, teams, invitations, notifications] = await Promise.all([
    Registration.countDocuments(), Entry.countDocuments(), Team.countDocuments(),
    Invitation.countDocuments(), Notification.countDocuments()
  ]);
  console.log("========== CURRENT LOCAL COUNTS ==========");
  console.log("Legacy Task 1 registrations (read-only): " + legacy);
  console.log("Task 2 entries: " + entries);
  console.log("Task 2 teams: " + teams);
  console.log("Task 2 invitations: " + invitations);
  console.log("Task 2 notifications: " + notifications);
}

async function run() {
  if (DRY_RUN && !INSPECT_LOCAL) {
    if (env.MONGODB_URI && !isLoopbackMongoUri(env.MONGODB_URI)) {
      throw new Error("Configured MONGODB_URI is not a permitted local loopback target; no connection was attempted.");
    }
    printPlan();
    console.log("No database was opened and no records or indexes were changed.");
    console.log("Use --inspect-local with a loopback MONGODB_URI to inspect local counts.");
    console.log("Use --apply-local with a loopback MONGODB_URI to create only the declared indexes.");
    return;
  }

  assertSafeTarget();
  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  try {
    printPlan();
    await inspectCounts();
    if (DRY_RUN) {
      console.log("DRY RUN complete. No indexes or documents were changed.");
      return;
    }
    for (const model of [Entry, Team, Invitation, Notification]) {
      await model.createIndexes();
      console.log("Indexes ensured: " + model.collection.collectionName);
    }
    console.log("Local Task 2 index preparation completed.");
  } finally {
    await mongoose.disconnect();
  }
}

run().catch(async (error) => {
  console.error("Task 2 migration stopped safely: " + error.message);
  try { await mongoose.disconnect(); } catch { /* preserve original error */ }
  process.exitCode = 1;
});
