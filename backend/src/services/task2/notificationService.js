import { randomUUID } from "node:crypto";
import Notification from "../../models/Notification.js";

export async function createTask2Notice({
  recipientId,
  eventId = null,
  eventCode = null,
  entryId = null,
  teamId = null,
  changeId = randomUUID(),
  action,
  reason = null,
  title,
  message,
  session
}) {
  if (!session) throw new TypeError("A MongoDB session is required to create a Task 2 notice.");
  const dedupeKey = String(changeId) + ":" + String(recipientId);
  await Notification.updateOne(
    { dedupeKey },
    {
      $setOnInsert: {
        recipientId, eventId, eventCode, entryId, teamId,
        changeId: String(changeId), dedupeKey, action, reason, title, message,
        readAt: null
      }
    },
    { upsert: true, session }
  );
  return dedupeKey;
}

export async function createTask2Notices(recipientIds, payload) {
  const uniqueRecipients = [...new Set((recipientIds || []).map(String))];
  for (const recipientId of uniqueRecipients) {
    await createTask2Notice({ ...payload, recipientId });
  }
}
