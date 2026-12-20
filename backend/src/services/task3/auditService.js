import mongoose from "mongoose";
import AuditLog from "../../models/AuditLog.js";
import { getFestivalNow } from "../task2/clockProcessor.js";

const SECRET_KEY = /(password|token|secret|authorization|cookie|credential|api.?key|csrf)/i;

export function sanitizeAuditValue(value, depth = 0) {
  if (value === null || value === undefined) return value ?? null;
  if (depth > 6) return "[TRUNCATED]";
  if (value instanceof Date) return new Date(value);
  if (value?._bsontype === "ObjectId") return String(value);
  if (typeof value === "string") return value.length > 2000 ? value.slice(0, 2000) + "…" : value;
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (Array.isArray(value)) return value.slice(0, 100).map(item => sanitizeAuditValue(item, depth + 1));
  if (typeof value === "object") {
    const source = typeof value.toObject === "function" ? value.toObject() : value;
    const result = {};
    for (const [key, nested] of Object.entries(source).slice(0, 100)) {
      result[key] = SECRET_KEY.test(key) ? "[REDACTED]" : sanitizeAuditValue(nested, depth + 1);
    }
    return result;
  }
  return String(value);
}

export async function appendAuditLog({
  actorType = "user", actorId = null, action, resourceType, resourceId,
  before = null, after = null, metadata = {}, session = null
}) {
  if (!["user", "system"].includes(actorType)) throw new TypeError("Audit actorType must be user or system.");
  if (actorType === "user" && !mongoose.isValidObjectId(actorId)) throw new TypeError("User audit actions require a valid actorId.");
  if (actorType === "system" && actorId) throw new TypeError("System audit actions cannot have a user actorId.");
  if (!String(action || "").trim() || !String(resourceType || "").trim() || !String(resourceId || "").trim()) {
    throw new TypeError("Audit action, resourceType and resourceId are required.");
  }
  const festivalTime = await getFestivalNow(session);
  const [record] = await AuditLog.create([{
    actorType, actorId, action: String(action).trim(), resourceType: String(resourceType).trim(),
    resourceId: String(resourceId), festivalTime,
    before: sanitizeAuditValue(before), after: sanitizeAuditValue(after),
    metadata: sanitizeAuditValue(metadata)
  }], session ? { session } : {});
  return record;
}

export async function listAuditLogs({ actor, filters = {} }) {
  if (actor?.role !== "admin") {
    const error = new Error("Audit log access is restricted to administrators.");
    error.statusCode = 403; error.code = "FORBIDDEN"; throw error;
  }
  const query = {};
  for (const key of ["eventId", "actorId"]) {
    if (filters[key]) {
      if (!mongoose.isValidObjectId(filters[key])) {
        const error = new Error("Invalid " + key + " filter.");
        error.statusCode = 422; error.code = "INVALID_INPUT"; throw error;
      }
      if (key === "eventId") query["metadata.eventId"] = String(filters.eventId);
      else query.actorId = filters.actorId;
    }
  }
  if (filters.resourceType) query.resourceType = String(filters.resourceType).slice(0, 100);
  if (filters.action) query.action = String(filters.action).slice(0, 120);
  const page = Math.max(1, Number.parseInt(filters.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(filters.limit, 10) || 25));
  const [records, total] = await Promise.all([
    AuditLog.find(query).sort({ festivalTime: -1, _id: -1 }).skip((page - 1) * limit).limit(limit)
      .populate({ path: "actorId", select: "name email" }).lean(),
    AuditLog.countDocuments(query)
  ]);
  return {
    items: records.map(item => ({
      ...item,
      actorLabel: item.actorType === "system" ? "System" : item.actorId?.name || "User",
      actor: item.actorType === "system" ? null : item.actorId
    })),
    page, limit, total, totalPages: Math.ceil(total / limit)
  };
}
