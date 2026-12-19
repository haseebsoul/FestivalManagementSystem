import mongoose from "mongoose";
import Festival from "../../models/Festival.js";
import Event from "../../models/Event.js";
import { parsePakistanDateTime } from "../../utils/pakistanTime.js";
import { withTransaction, touchEventWrites } from "./transactionService.js";
import {
  expireEventInvitations,
  expireEventWaitingEntries
} from "./rosterLockService.js";

function httpError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function serializeFestival(festival) {
  return {
    id: festival._id,
    profileId: festival.profileId,
    title: festival.title,
    firstFestivalDate: festival.firstFestivalDate.toISOString(),
    festivalClockAt: festival.festivalClockAt.toISOString(),
    timezone: festival.timezone,
    datesLocked: Boolean(festival.datesLockedAt),
    datesLockedAt: festival.datesLockedAt ? festival.datesLockedAt.toISOString() : null,
    updatedAt: festival.updatedAt
  };
}

/**
 * Advances the authoritative PKT festival clock and applies every event
 * closing boundary crossed by the requested advance, in chronological order.
 * The process/server clock is never consulted for a business decision.
 */
export async function advanceFestivalClockWithSweep(value) {
  const requestedClock = parsePakistanDateTime(value);

  return withTransaction(async (session) => {
    const festival = await Festival.findOne({ profileId: "P27" }).session(session);
    if (!festival) throw httpError("Festival has not been configured.", 404);

    const previousClock = new Date(festival.festivalClockAt);
    if (requestedClock.getTime() <= previousClock.getTime()) {
      throw httpError("Festival clock must move strictly forward.", 409);
    }

    const closingEvents = await Event.find({
      publicationStatus: "Published",
      closingAt: { $gt: previousClock, $lte: requestedClock }
    }).sort({ closingAt: 1, code: 1 }).session(session);

    let expiredEntries = 0;
    let expiredInvitations = 0;
    const processedClosings = [];

    for (const event of closingEvents) {
      const closingClock = new Date(event.closingAt);
      festival.festivalClockAt = closingClock;
      await festival.save({ session });

      await touchEventWrites(event._id, session);
      expiredInvitations += await expireEventInvitations(event, closingClock, session);
      expiredEntries += await expireEventWaitingEntries(event, closingClock, session);

      processedClosings.push({
        eventCode: event.code,
        closingAt: closingClock.toISOString()
      });
    }

    festival.festivalClockAt = requestedClock;
    await festival.save({ session });

    return {
      ...serializeFestival(festival),
      sweep: {
        processedClosings,
        expiredEntries,
        expiredInvitations
      }
    };
  });
}
