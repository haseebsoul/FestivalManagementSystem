import Event from "../models/Event.js";
import Festival from "../models/Festival.js";

function httpError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function getEventState(event, clock) {
  if (clock < new Date(event.openingAt)) return "Upcoming";
  if (clock < new Date(event.closingAt)) return "Open";
  return "Closed";
}

export async function getOrganizerDashboard(organizerId) {
  const festival = await Festival.findOne({ profileId: "P27" }).lean();

  if (!festival) {
    throw httpError("Festival configuration has not been created.", 503);
  }

  const events = await Event.find({ organizerId })
    .select("code title format fee capacity registrationCount openingAt closingAt publicationStatus")
    .sort({ createdAt: -1 })
    .lean();

  const summary = {
    total: events.length,
    draft: 0,
    published: 0,
    upcoming: 0,
    open: 0,
    closed: 0
  };

  const clock = new Date(festival.festivalClockAt);

  const formattedEvents = events.map((event) => {
    const state = event.publicationStatus === "Published"
      ? getEventState(event, clock)
      : "Draft";

    if (event.publicationStatus === "Draft") {
      summary.draft += 1;
    } else {
      summary.published += 1;
      summary[state.toLowerCase()] += 1;
    }

    return {
      id: event._id,
      code: event.code,
      title: event.title,
      format: event.format,
      fee: event.fee,
      capacity: event.capacity,
      registrationCount: event.registrationCount || 0,
      openingAt: event.openingAt,
      closingAt: event.closingAt,
      publicationStatus: event.publicationStatus,
      state
    };
  });

  return {
    festival: {
      title: festival.title,
      festivalClockAt: festival.festivalClockAt,
      timezone: festival.timezone
    },
    summary,
    events: formattedEvents
  };
}
