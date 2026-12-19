import { randomUUID } from "node:crypto";
import Notification from "../../models/Notification.js";
import Festival from "../../models/Festival.js";

export async function createTask2Notice({
  recipientId, eventId = null, eventCode = null, entryId = null, teamId = null,
  changeId = randomUUID(), action, reason = null, title, message, session
}) {
  if (!session) throw new TypeError("A MongoDB session is required to create a Task 2 notice.");
  const dedupeKey = String(changeId) + ":" + String(recipientId);
  await Notification.updateOne(
    { dedupeKey },
    { $setOnInsert: {
      recipientId, eventId, eventCode, entryId, teamId,
      changeId: String(changeId), dedupeKey, action, reason, title, message, readAt: null
    } },
    { upsert: true, session }
  );
  return dedupeKey;
}

export async function createTask2Notices(recipientIds, payload) {
  for (const recipientId of [...new Set((recipientIds || []).map(String))]) {
    await createTask2Notice({ ...payload, recipientId });
  }
}

async function readClock() {
  const festival = await Festival.findOne({ profileId: "P27" }).select("festivalClockAt").lean();
  if (!festival) {
    const error = new Error("Festival has not been configured.");
    error.statusCode = 503;
    throw error;
  }
  return festival.festivalClockAt;
}

export async function listTask2Notifications(recipientId, options = {}) {
  const page = Math.max(1, Number.parseInt(options.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(options.limit, 10) || 20));
  const filter = { recipientId };
  if (options.unreadOnly === true || options.unreadOnly === "true") filter.readAt = null;

  const [items, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ recipientId, readAt: null })
  ]);
  return { items, page, limit, total, unreadCount, totalPages: Math.ceil(total / limit) };
}

export async function markTask2NotificationRead(recipientId, notificationId) {
  const clock = await readClock();
  const notification = await Notification.findOne({ _id: notificationId, recipientId });
  if (!notification) {
    const error = new Error("Notification not found.");
    error.statusCode = 404;
    throw error;
  }
  if (!notification.readAt) {
    notification.readAt = clock;
    await notification.save();
  }
  return notification.toObject();
}

export async function markAllTask2NotificationsRead(recipientId) {
  const clock = await readClock();
  const result = await Notification.updateMany(
    { recipientId, readAt: null },
    { $set: { readAt: clock } }
  );
  const unreadCount = await Notification.countDocuments({ recipientId, readAt: null });
  return { markedRead: result.modifiedCount, unreadCount };
}
