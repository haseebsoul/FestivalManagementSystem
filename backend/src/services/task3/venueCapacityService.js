import Entry from "../../models/Entry.js";
import Registration from "../../models/Registration.js";
import Session from "../../models/Session.js";
import Venue from "../../models/Venue.js";

/**
 * Venue seats are counted from admitted (confirmed) entries, not event
 * enrollment capacity: one seat per admitted Workshop entrant and four
 * seats per admitted Competition team.
 */
export function seatsPerAdmittedEntry(event) {
  return event?.format === "Competition" ? 4 : 1;
}

export async function admittedEntryCount(eventId, session = null) {
  let confirmedQuery = Entry.countDocuments({ eventId, status: "confirmed", active: true });
  let legacyQuery = Registration.countDocuments({ eventId });
  if (session) {
    confirmedQuery = confirmedQuery.session(session);
    legacyQuery = legacyQuery.session(session);
  }
  const [confirmed, legacy] = await Promise.all([confirmedQuery, legacyQuery]);
  return confirmed + legacy;
}

export async function requiredVenueSeats(event, session = null, extraAdmitted = 0) {
  const admitted = await admittedEntryCount(event._id, session);
  return (admitted + extraAdmitted) * seatsPerAdmittedEntry(event);
}

export async function allocatedVenueCapacity(eventId, session = null) {
  let sessionQuery = Session.findOne({ eventId }).select("venueId");
  if (session) sessionQuery = sessionQuery.session(session);
  const scheduled = await sessionQuery.lean();
  if (!scheduled) return null;
  let venueQuery = Venue.findById(scheduled.venueId).select("capacity active");
  if (session) venueQuery = venueQuery.session(session);
  const venue = await venueQuery.lean();
  return venue ? venue.capacity : null;
}

/** True when unscheduled, or when one more admitted entry fits the venue. */
export async function hasVenueSeatsForOneMore(event, session = null) {
  const capacity = await allocatedVenueCapacity(event._id, session);
  if (capacity === null) return true;
  const required = await requiredVenueSeats(event, session, 1);
  return required <= capacity;
}
