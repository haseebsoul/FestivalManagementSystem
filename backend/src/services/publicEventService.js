import Event from "../models/Event.js";
import Festival from "../models/Festival.js";
import User from "../models/User.js";

const PAGE_SIZE = 6;

const STATE_ORDER = {
  Upcoming: 1,
  Open: 2,
  Closed: 3
};

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function getEventState(event, festivalClockAt) {
  const clock = new Date(festivalClockAt).getTime();
  const opening = new Date(event.openingAt).getTime();
  const closing = new Date(event.closingAt).getTime();

  if (clock < opening) return "Upcoming";
  if (clock < closing) return "Open";
  return "Closed";
}

function formatPakistanDateTime(value) {
  if (!value) return null;

  const date = new Date(value);

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(date);

  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value])
  );

  return `${values.year}-${values.month}-${values.day}T${values.hour}:${values.minute}`;
}

function serializePublicEvent(event, festivalClockAt) {
  return {
    id: event._id,
    code: event.code,
    title: event.title,
    description: event.description,
    format: event.format,
    capacity: event.capacity,
    fee: event.fee,
    openingAt: formatPakistanDateTime(event.openingAt),
    closingAt: formatPakistanDateTime(event.closingAt),
    state: getEventState(event, festivalClockAt)
  };
}

async function getFestival() {
  const festival = await Festival.findOne({ profileId: "P27" }).lean();

  if (!festival) {
    const error = new Error("Festival configuration has not been created.");
    error.statusCode = 503;
    throw error;
  }

  return festival;
}

export async function getHomeData() {
  const festival = await getFestival();
  const clock = festival.festivalClockAt;

  const publishedEvents = await Event.find({
    publicationStatus: "Published"
  })
    .select("code title format fee openingAt closingAt")
    .sort({ closingAt: 1, code: 1 })
    .lean();

  const upcomingDeadlines = publishedEvents
    .filter((event) => new Date(event.closingAt) > new Date(clock))
    .slice(0, 3)
    .map((event) => ({
      code: event.code,
      title: event.title,
      closingAt: formatPakistanDateTime(event.closingAt)
    }));

  const firstDate = new Date(festival.firstFestivalDate);
  const festivalEndDate = new Date(firstDate);
  festivalEndDate.setUTCDate(festivalEndDate.getUTCDate() + 2);

  return {
    profileId: festival.profileId,
    title: festival.title,
    firstFestivalDate: formatPakistanDateTime(firstDate).slice(0, 10),
    lastFestivalDate: formatPakistanDateTime(festivalEndDate).slice(0, 10),
    festivalClockAt: formatPakistanDateTime(clock),
    timezone: "Asia/Karachi",
    publishedEventsCount: publishedEvents.length,
    upcomingDeadlines
  };
}

export async function getPublicEvents(query) {
  const festival = await getFestival();
  const clock = festival.festivalClockAt;

  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const search = String(query.search || "").trim();
  const format = String(query.format || "").trim();
  const requestedState = String(query.state || "").trim();
  const sort = String(query.sort || "default").trim();

  if (format && !["Workshop", "Competition"].includes(format)) {
    const error = new Error("Format must be Workshop or Competition.");
    error.statusCode = 400;
    throw error;
  }

  if (
    requestedState &&
    !["Upcoming", "Open", "Closed"].includes(requestedState)
  ) {
    const error = new Error("Invalid event state filter.");
    error.statusCode = 400;
    throw error;
  }

  if (sort && !["default", "fee", "closing"].includes(sort)) {
    const error = new Error("Sort must be default, fee, or closing.");
    error.statusCode = 400;
    throw error;
  }

  const filter = {
    publicationStatus: "Published"
  };

  if (format) filter.format = format;

  if (search) {
    const expression = new RegExp(escapeRegex(search), "i");
    filter.title = expression;
  }

  const events = await Event.find(filter)
    .select("code title format fee openingAt closingAt")
    .lean();

  let results = events.map((event) => ({
    ...event,
    state: getEventState(event, clock)
  }));

  if (requestedState) {
    results = results.filter((event) => event.state === requestedState);
  }

  if (sort === "fee") {
    results.sort((a, b) =>
      a.fee - b.fee || a.code.localeCompare(b.code, "en")
    );
  } else if (sort === "closing") {
    results.sort((a, b) =>
      new Date(a.closingAt) - new Date(b.closingAt) ||
      a.code.localeCompare(b.code, "en")
    );
  } else {
    results.sort((a, b) =>
      STATE_ORDER[a.state] - STATE_ORDER[b.state] ||
      new Date(a.closingAt) - new Date(b.closingAt) ||
      a.code.localeCompare(b.code, "en")
    );
  }

  const totalResults = results.length;
  const totalPages = Math.ceil(totalResults / PAGE_SIZE);
  const startIndex = (page - 1) * PAGE_SIZE;

  const paginatedEvents = results
    .slice(startIndex, startIndex + PAGE_SIZE)
    .map((event) => serializePublicEvent(event, clock));

  return {
    events: paginatedEvents,
    pagination: {
      page,
      pageSize: PAGE_SIZE,
      totalResults,
      totalPages
    },
    filters: {
      search,
      format: format || null,
      state: requestedState || null,
      sort
    },
    festivalClockAt: formatPakistanDateTime(clock)
  };
}

export async function getPublicEventDetails(code) {
  const festival = await getFestival();

  const event = await Event.findOne({
    code: String(code).trim().toUpperCase(),
    publicationStatus: "Published"
  }).lean();

  if (!event) {
    const error = new Error("Published event not found.");
    error.statusCode = 404;
    throw error;
  }

  const organizer = await User.findById(event.organizerId)
    .select("name")
    .lean();

  return {
    ...serializePublicEvent(event, festival.festivalClockAt),
    organizerName: organizer?.name || "Organizer"
  };
}
