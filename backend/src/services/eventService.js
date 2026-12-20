import mongoose from "mongoose";
import Event from "../models/Event.js";
import User from "../models/User.js";
import Festival from "../models/Festival.js";
import { parsePakistanDateTime } from "../utils/pakistanTime.js";
import { allocatedVenueCapacity, requiredVenueSeats } from "./task3/venueCapacityService.js";

function httpError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

const EDITABLE_FIELDS = [
  "title",
  "description",
  "imageUrl",
  "format",
  "capacity",
  "fee",
  "openingAt",
  "closingAt"
];

function normalizeEventInput(data, partial = false) {
  const result = {};

  if (!partial || Object.hasOwn(data, "title")) {
    result.title = String(data.title || "").trim();
    if (!result.title || result.title.length > 150) {
      throw httpError("Event title must contain 1 to 150 characters.", 422);
    }
  }

  if (!partial || Object.hasOwn(data, "description")) {
    result.description = String(data.description || "").trim();
    if (!result.description || result.description.length > 5000) {
      throw httpError("Description must contain 1 to 5000 characters.", 422);
    }
  }

  if (Object.hasOwn(data, "imageUrl")) {
    const raw = data.imageUrl === null ? "" : String(data.imageUrl || "").trim();
    if (raw && (raw.length > 2048 || !(/^https:\/\/[^\s]+$/i.test(raw) || /^\/(?!\/)[^\s]*$/.test(raw)))) {
      throw httpError("Event image must be an https URL or a site-relative path.", 422);
    }
    result.imageUrl = raw || null;
  }

  if (!partial || Object.hasOwn(data, "format")) {
    result.format = data.format;
    if (!["Workshop", "Competition"].includes(result.format)) {
      throw httpError("Format must be Workshop or Competition.", 422);
    }
  }

  if (!partial || Object.hasOwn(data, "capacity")) {
    result.capacity = Number(data.capacity);
    if (
      !Number.isInteger(result.capacity) ||
      result.capacity < 1 ||
      result.capacity > 24
    ) {
      throw httpError("Capacity must be a whole number from 1 to 24.", 422);
    }
  }

  if (!partial || Object.hasOwn(data, "fee")) {
    result.fee = Number(data.fee);
    if (
      !Number.isInteger(result.fee) ||
      result.fee < 0 ||
      result.fee > 6000
    ) {
      throw httpError("Fee must be a whole number from PKR 0 to PKR 6,000.", 422);
    }
  }

  if (!partial || Object.hasOwn(data, "openingAt")) {
    result.openingAt = parsePakistanDateTime(data.openingAt);
  }

  if (!partial || Object.hasOwn(data, "closingAt")) {
    result.closingAt = parsePakistanDateTime(data.closingAt);
  }

  return result;
}

function validateEventWindow(data, festival) {
  if (data.openingAt >= data.closingAt) {
    throw httpError("Closing time must be later than opening time.", 422);
  }

  if (data.closingAt >= festival.firstFestivalDate) {
    throw httpError(
      "Event registration must close strictly before midnight on the first festival date.",
      422
    );
  }
}

function getEventState(event, festivalClock) {
  if (festivalClock < event.openingAt) return "Upcoming";
  if (festivalClock < event.closingAt) return "Open";
  return "Closed";
}

function serializeEvent(event, festivalClock) {
  return {
    id: event._id,
    code: event.code,
    title: event.title,
    description: event.description,
    imageUrl: event.imageUrl || null,
    format: event.format,
    capacity: event.capacity,
    fee: event.fee,
    openingAt: event.openingAt,
    closingAt: event.closingAt,
    organizerId: event.organizerId,
    publicationStatus: event.publicationStatus,
    state: event.cancelledAt
      ? "Cancelled"
      : event.publicationStatus === "Published"
        ? getEventState(event, festivalClock)
        : "Draft",
    cancelledAt: event.cancelledAt || null,
    cancellationReason: event.cancellationReason || null,
    publishedAt: event.publishedAt,
    createdAt: event.createdAt,
    updatedAt: event.updatedAt
  };
}

async function getConfiguredFestival(session) {
  const festival = await Festival.findOne({ profileId: "P27" }).session(session);

  if (!festival) {
    throw httpError("Configure the festival before managing events.", 409);
  }

  return festival;
}

async function acquireOrganizerScheduleLock(organizerId, session) {
  const result = await User.updateOne(
    { _id: organizerId, role: "organizer" },
    { $inc: { scheduleRevision: 1 } },
    { session }
  );

  if (result.matchedCount !== 1) {
    throw httpError("Organizer account was not found.", 404);
  }
}

async function assertWorkshopAvailability({
  organizerId,
  openingAt,
  closingAt,
  excludeEventId,
  session
}) {
  const query = {
    organizerId,
    format: "Workshop",
    publicationStatus: "Published",
    openingAt: { $lt: closingAt },
    closingAt: { $gt: openingAt }
  };

  if (excludeEventId) {
    query._id = { $ne: excludeEventId };
  }

  const overlaps = await Event.countDocuments(query).session(session);

  if (overlaps >= 2) {
    throw httpError(
      "This publication would exceed the limit of two overlapping published Workshops for this organizer.",
      409
    );
  }
}

function assertAllowedFields(data, allowedFields) {
  const invalid = Object.keys(data).filter(
    (key) => !allowedFields.includes(key)
  );

  if (invalid.length) {
    throw httpError(
      `These fields cannot be changed: ${invalid.join(", ")}.`,
      422
    );
  }
}

export async function createEvent(organizerId, data) {
  assertAllowedFields(data, ["code", ...EDITABLE_FIELDS]);

  const code = String(data.code || "").trim().toUpperCase();

  if (!/^[A-Z0-9]{1,30}$/.test(code)) {
    throw httpError(
      "Event code must contain 1 to 30 uppercase English letters or digits only.",
      422
    );
  }

  const normalized = normalizeEventInput(data);
  const festival = await Festival.findOne({ profileId: "P27" });

  if (!festival) {
    throw httpError("Configure the festival before creating events.", 409);
  }

  validateEventWindow(normalized, festival);

  try {
    const event = await Event.create({
      code,
      ...normalized,
      feePaisa: normalized.fee * 100,
      organizerId,
      publicationStatus: "Draft",
      publishedAt: null
    });

    return serializeEvent(event, festival.festivalClockAt);
  } catch (error) {
    if (error.code === 11000) {
      throw httpError("This event code is already in use.", 409);
    }
    throw error;
  }
}

export async function getOrganizerEvents(organizerId, search = "") {
  const festival = await Festival.findOne({ profileId: "P27" });

  if (!festival) {
    throw httpError("Festival has not been configured.", 409);
  }

  const query = { organizerId };

  const trimmed = String(search || "").trim();

  if (trimmed) {
    const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp(escaped, "i");

    query.$or = [
      { title: pattern },
      { code: pattern }
    ];
  }

  const events = await Event.find(query)
    .sort({ createdAt: -1, code: 1 })
    .lean();

  return events.map((event) =>
    serializeEvent(event, festival.festivalClockAt)
  );
}

export async function getEventForUser(eventId, user) {
  if (!mongoose.isValidObjectId(eventId)) {
    throw httpError("Invalid event identifier.", 400);
  }

  const event = await Event.findById(eventId);

  if (!event) {
    throw httpError("Event not found.", 404);
  }

  const isOwner = event.organizerId.toString() === user._id.toString();
  const isAdmin = user.role === "admin";

  if (!isOwner && !isAdmin) {
    throw httpError("You cannot access this event.", 403);
  }

  const festival = await Festival.findOne({ profileId: "P27" });

  if (!festival) {
    throw httpError("Festival has not been configured.", 409);
  }

  return serializeEvent(event, festival.festivalClockAt);
}

export async function updateEvent(eventId, organizerId, data) {
  assertAllowedFields(data, EDITABLE_FIELDS);

  if (!mongoose.isValidObjectId(eventId)) {
    throw httpError("Invalid event identifier.", 400);
  }

  const session = await mongoose.startSession();
  let savedEvent;

  try {
    await session.withTransaction(async () => {
      const event = await Event.findOne({
        _id: eventId,
        organizerId
      }).session(session);

      if (!event) {
        throw httpError("Event not found or you do not own it.", 404);
      }
      if (event.cancelledAt) {
        throw httpError("A cancelled event cannot be edited.", 409);
      }

      const festival = await getConfiguredFestival(session);
      const now = festival.festivalClockAt;

      if (
        event.publicationStatus === "Published" &&
        now >= event.openingAt
      ) {
        assertAllowedFields(data, ["title", "description", "imageUrl"]);

        if (Object.hasOwn(data, "title")) {
          event.title = String(data.title || "").trim();
        }

        if (Object.hasOwn(data, "description")) {
          event.description = String(data.description || "").trim();
        }

        if (Object.hasOwn(data, "imageUrl")) {
          const raw = data.imageUrl === null ? "" : String(data.imageUrl || "").trim();
          if (raw && (raw.length > 2048 || !(/^https:\/\/[^\s]+$/i.test(raw) || /^\/(?!\/)[^\s]*$/.test(raw)))) {
            throw httpError("Event image must be an https URL or a site-relative path.", 422);
          }
          event.imageUrl = raw || null;
        }

        if (!event.title || event.title.length > 150) {
          throw httpError("Event title must contain 1 to 150 characters.", 422);
        }

        if (!event.description || event.description.length > 5000) {
          throw httpError("Description must contain 1 to 5000 characters.", 422);
        }
      } else {
        const normalized = normalizeEventInput(data, true);

        Object.assign(event, normalized);
        if (Object.hasOwn(normalized, "fee")) event.feePaisa = normalized.fee * 100;

        validateEventWindow(
          {
            openingAt: event.openingAt,
            closingAt: event.closingAt
          },
          festival
        );

        if (event.publicationStatus === "Published") {
          await acquireOrganizerScheduleLock(organizerId, session);

          if (event.format === "Workshop") {
            await assertWorkshopAvailability({
              organizerId,
              openingAt: event.openingAt,
              closingAt: event.closingAt,
              excludeEventId: event._id,
              session
            });
          }
        }
      }

      const venueCapacity = await allocatedVenueCapacity(event._id, session);
      if (venueCapacity !== null
        && await requiredVenueSeats(event, session) > venueCapacity) {
        throw httpError(
          "This change would exceed the allocated venue capacity. Move the event to a larger venue first.",
          409
        );
      }

      await event.save({ session });
      savedEvent = event;
    });

    const festival = await Festival.findOne({ profileId: "P27" });
    return serializeEvent(savedEvent, festival.festivalClockAt);
  } finally {
    await session.endSession();
  }
}

export async function publishEvent(eventId, organizerId) {
  if (!mongoose.isValidObjectId(eventId)) {
    throw httpError("Invalid event identifier.", 400);
  }

  const session = await mongoose.startSession();
  let publishedEvent;

  try {
    await session.withTransaction(async () => {
      const event = await Event.findOne({
        _id: eventId,
        organizerId
      }).session(session);

      if (!event) {
        throw httpError("Event not found or you do not own it.", 404);
      }

      if (event.cancelledAt) {
        throw httpError("A cancelled event cannot be published again.", 409);
      }
      if (event.publicationStatus === "Published") {
        throw httpError("This event is already published.", 409);
      }

      const festival = await getConfiguredFestival(session);

      if (festival.festivalClockAt >= event.openingAt) {
        throw httpError(
          "An event can only be published before its registration opening time.",
          409
        );
      }

      validateEventWindow(event, festival);

      await acquireOrganizerScheduleLock(organizerId, session);

      if (event.format === "Workshop") {
        await assertWorkshopAvailability({
          organizerId,
          openingAt: event.openingAt,
          closingAt: event.closingAt,
          session
        });
      }

      event.publicationStatus = "Published";
      event.publishedAt = festival.festivalClockAt;

      await event.save({ session });

      if (!festival.datesLockedAt) {
        festival.datesLockedAt = festival.festivalClockAt;
        await festival.save({ session });
      }

      publishedEvent = event;
    });

    const festival = await Festival.findOne({ profileId: "P27" });
    return serializeEvent(publishedEvent, festival.festivalClockAt);
  } finally {
    await session.endSession();
  }
}

export async function unpublishEvent(eventId, organizerId) {
  if (!mongoose.isValidObjectId(eventId)) {
    throw httpError("Invalid event identifier.", 400);
  }

  const session = await mongoose.startSession();
  let savedEvent;

  try {
    await session.withTransaction(async () => {
      const event = await Event.findOne({
        _id: eventId,
        organizerId
      }).session(session);

      if (!event) {
        throw httpError("Event not found or you do not own it.", 404);
      }

      if (event.cancelledAt) {
        throw httpError("A cancelled event cannot be unpublished; its public cancellation record is permanent.", 409);
      }
      if (event.publicationStatus !== "Published") {
        throw httpError("This event is not currently published.", 409);
      }

      const festival = await getConfiguredFestival(session);

      if (festival.festivalClockAt >= event.openingAt) {
        throw httpError(
          "An event cannot be unpublished at or after its opening time.",
          409
        );
      }

      await acquireOrganizerScheduleLock(organizerId, session);

      event.publicationStatus = "Draft";
      await event.save({ session });

      savedEvent = event;
    });

    const festival = await Festival.findOne({ profileId: "P27" });
    return serializeEvent(savedEvent, festival.festivalClockAt);
  } finally {
    await session.endSession();
  }
}