import mongoose from "mongoose";
import Festival from "../models/Festival.js";
import Event from "../models/Event.js";
import {
  parsePakistanDate,
  parsePakistanDateTime
} from "../utils/pakistanTime.js";

const PROFILE_ID = "P27";
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function httpError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function serializeFestival(festival) {
  if (!festival) return null;

  return {
    id: festival._id,
    profileId: festival.profileId,
    title: festival.title,
    firstFestivalDate: festival.firstFestivalDate.toISOString(),
    festivalClockAt: festival.festivalClockAt.toISOString(),
    timezone: festival.timezone,
    datesLocked: Boolean(festival.datesLockedAt),
    datesLockedAt: festival.datesLockedAt
      ? festival.datesLockedAt.toISOString()
      : null,
    updatedAt: festival.updatedAt
  };
}

export async function getFestivalConfiguration() {
  const festival = await Festival.findOne({ profileId: PROFILE_ID });

  if (!festival) {
    throw httpError("Festival has not been configured yet.", 404);
  }

  return serializeFestival(festival);
}

export async function configureFestival(data) {
  const title = String(data.title || "").trim();

  if (!title || title.length > 200) {
    throw httpError("Festival title must contain 1 to 200 characters.", 422);
  }

  const firstFestivalDate = parsePakistanDate(data.firstFestivalDate);

  const session = await mongoose.startSession();
  let savedFestival;

  try {
    await session.withTransaction(async () => {
      let festival = await Festival.findOne({
        profileId: PROFILE_ID
      }).session(session);

      // Initial configuration.
      if (!festival) {
        if (!data.initialClock) {
          throw httpError(
            "Initial festival clock is required for first configuration.",
            422
          );
        }

        const initialClock = parsePakistanDateTime(data.initialClock);

        if (
          initialClock.getTime() >
          firstFestivalDate.getTime() - SEVEN_DAYS_MS
        ) {
          throw httpError(
            "The initial festival clock must be at least seven days before the festival begins.",
            422
          );
        }

        const created = await Festival.create(
          [{
            profileId: PROFILE_ID,
            title,
            firstFestivalDate,
            festivalClockAt: initialClock,
            timezone: "Asia/Karachi"
          }],
          { session }
        );

        festival = created[0];
        savedFestival = festival;
        return;
      }

      if (data.initialClock) {
        throw httpError(
          "The initial clock can only be configured once. Use Advance Clock instead.",
          409
        );
      }

      const dateChanged =
        festival.firstFestivalDate.getTime() !==
        firstFestivalDate.getTime();

      if (dateChanged && festival.datesLockedAt) {
        throw httpError(
          "Festival dates are permanently locked after the first event publication.",
          409
        );
      }

      if (dateChanged) {
        const invalidEvents = await Event.find({
          closingAt: { $gte: firstFestivalDate }
        })
          .select("code")
          .session(session)
          .lean();

        if (invalidEvents.length > 0) {
          throw httpError(
            `Date change rejected. These events would become invalid: ${invalidEvents.map((event) => event.code).join(", ")}`,
            409
          );
        }
      }

      festival.title = title;
      festival.firstFestivalDate = firstFestivalDate;

      await festival.save({ session });
      savedFestival = festival;
    });

    return serializeFestival(savedFestival);
  } catch (error) {
    if (error.code === 11000) {
      throw httpError("Festival configuration already exists.", 409);
    }

    throw error;
  } finally {
    await session.endSession();
  }
}

export async function advanceFestivalClock(value) {
  const newClock = parsePakistanDateTime(value);

  const updated = await Festival.findOneAndUpdate(
    {
      profileId: PROFILE_ID,
      festivalClockAt: { $lt: newClock }
    },
    {
      $set: { festivalClockAt: newClock }
    },
    {
      new: true,
      runValidators: true
    }
  );

  if (updated) {
    return serializeFestival(updated);
  }

  const existing = await Festival.findOne({ profileId: PROFILE_ID });

  if (!existing) {
    throw httpError("Festival has not been configured yet.", 404);
  }

  throw httpError(
    "Festival clock must move strictly forward. Earlier or identical times are rejected.",
    409
  );
}