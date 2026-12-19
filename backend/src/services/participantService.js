import mongoose from "mongoose";
import User from "../models/User.js";
import Event from "../models/Event.js";
import Festival from "../models/Festival.js";
import Registration from "../models/Registration.js";

function httpError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function getState(event, clock) {
  if (clock < new Date(event.openingAt)) return "Upcoming";
  if (clock < new Date(event.closingAt)) return "Open";
  return "Closed";
}

function serializeProfile(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    university: user.university,
    academicDivision: user.academicDivision
  };
}

export async function getParticipantProfile(userId) {
  const user = await User.findById(userId)
    .select("name email role university academicDivision")
    .lean();

  if (!user) throw httpError("Participant account not found.", 404);

  return serializeProfile(user);
}

export async function updateParticipantProfile(userId, data) {
  const updates = {};

  if (Object.hasOwn(data, "name")) {
    const name = String(data.name || "").trim();

    if (!name || name.length > 100) {
      throw httpError("Name must contain 1 to 100 characters.", 422);
    }

    updates.name = name;
  }

  if (Object.hasOwn(data, "university")) {
    const university = String(data.university || "").trim();

    if (!university || university.length > 150) {
      throw httpError("University must contain 1 to 150 characters.", 422);
    }

    updates.university = university;
  }

  if (Object.keys(updates).length === 0) {
    throw httpError("Provide a name or university to update.", 422);
  }

  const user = await User.findOneAndUpdate(
    { _id: userId, role: "participant" },
    { $set: updates },
    { returnDocument: "after", runValidators: true }
  ).select("name email role university academicDivision");

  if (!user) throw httpError("Participant account not found.", 404);

  return serializeProfile(user);
}

export async function registerForEvent(participantId, eventCode) {
  const code = String(eventCode || "").trim().toUpperCase();

  if (!/^[A-Z0-9]{1,30}$/.test(code)) {
    throw httpError("Invalid event code.", 400);
  }

  const session = await mongoose.startSession();
  let registration;

  try {
    await session.withTransaction(async () => {
      const festival = await Festival.findOne({ profileId: "P27" })
        .session(session)
        .lean();

      if (!festival) {
        throw httpError("Festival has not been configured.", 503);
      }

      const event = await Event.findOne({
        code,
        publicationStatus: "Published"
      }).session(session);

      if (!event) throw httpError("Published event not found.", 404);

      const clock = new Date(festival.festivalClockAt);

      if (getState(event, clock) !== "Open") {
        throw httpError("Registration is not currently open for this event.", 409);
      }

      const updatedEvent = await Event.findOneAndUpdate(
        {
          _id: event._id,
          publicationStatus: "Published",
          openingAt: { $lte: clock },
          closingAt: { $gt: clock },
          $or: [
            { registrationCount: { $lt: event.capacity } },
            { registrationCount: { $exists: false } }
          ]
        },
        { $inc: { registrationCount: 1 } },
        { returnDocument: "after", session }
      );

      if (!updatedEvent) {
        throw httpError("This event has reached its maximum capacity.", 409);
      }

      const created = await Registration.create(
        [{
          participantId,
          eventId: event._id
        }],
        { session }
      );

      registration = created[0];
    });

    return {
      id: registration._id,
      eventCode: code,
      registeredAt: registration.registeredAt
    };
  } catch (error) {
    if (error.code === 11000) {
      throw httpError("You are already registered for this event.", 409);
    }

    throw error;
  } finally {
    await session.endSession();
  }
}

export async function getParticipantDashboard(participantId) {
  const festival = await Festival.findOne({ profileId: "P27" }).lean();

  if (!festival) throw httpError("Festival has not been configured.", 503);

  const registrations = await Registration.find({ participantId })
    .populate({
      path: "eventId",
      select: "code title format fee openingAt closingAt publicationStatus"
    })
    .sort({ registeredAt: -1 })
    .lean();

  const clock = new Date(festival.festivalClockAt);

  const events = registrations
    .filter((item) => item.eventId)
    .map((item) => ({
      registrationId: item._id,
      registeredAt: item.registeredAt,
      code: item.eventId.code,
      title: item.eventId.title,
      format: item.eventId.format,
      fee: item.eventId.fee,
      openingAt: item.eventId.openingAt,
      closingAt: item.eventId.closingAt,
      state: getState(item.eventId, clock)
    }));

  return {
    festivalClockAt: festival.festivalClockAt,
    totalRegistrations: events.length,
    events
  };
}
