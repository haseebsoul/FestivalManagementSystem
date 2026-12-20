import Entry from "../../models/Entry.js";
import Session from "../../models/Session.js";

/**
 * Returns minimal details for an overlapping session involving any supplied
 * participant who already has a confirmed entry in another event.
 *
 * The caller must acquire the festival scheduling barrier and participant
 * write points before calling this function.
 */
export async function findParticipantScheduleConflict(
  eventId,
  participantIds,
  session
) {
  if (!session) throw new TypeError("A MongoDB session is required.");

  const ids = [...new Set((participantIds || []).map(String))];
  if (!ids.length) return null;

  const targetSession = await Session.findOne({ eventId })
    .select("startsAt endsAt")
    .session(session)
    .lean();

  if (!targetSession) return null;

  const otherEntries = await Entry.find({
    eventId: { $ne: eventId },
    status: "confirmed",
    memberIds: { $in: ids }
  })
    .select("eventId")
    .session(session)
    .lean();

  const otherEventIds = [
    ...new Set(otherEntries.map((entry) => String(entry.eventId)))
  ];

  if (!otherEventIds.length) return null;

  const conflict = await Session.findOne({
    eventId: { $in: otherEventIds },
    startsAt: { $lt: targetSession.endsAt },
    endsAt: { $gt: targetSession.startsAt }
  })
    .select("_id startsAt endsAt")
    .session(session)
    .lean();

  if (!conflict) return null;

  return {
    conflictSessionId: String(conflict._id),
    startsAt: conflict.startsAt,
    endsAt: conflict.endsAt
  };
}