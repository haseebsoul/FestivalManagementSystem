import bcrypt from "bcryptjs";
import User from "../models/User.js";
import Event from "../models/Event.js";
import Festival from "../models/Festival.js";

const ROLES = ["participant", "organizer", "admin", "judge"];

function httpError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function getEventState(event, clock) {
  if (clock < new Date(event.openingAt)) return "Upcoming";
  if (clock < new Date(event.closingAt)) return "Open";
  return "Closed";
}

function serializeUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    university: user.university || null,
    academicDivision: user.academicDivision || null,
    createdAt: user.createdAt
  };
}

export async function createManagedUser(data) {
  const name = String(data.name || "").trim();
  const email = normalizeEmail(data.email);
  const password = String(data.password || "");
  const role = String(data.role || "").trim();

  if (!name || name.length > 100) {
    throw httpError("Name must contain 1 to 100 characters.", 422);
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw httpError("Enter a valid email address.", 422);
  }

  if (!["organizer", "judge"].includes(role)) {
    throw httpError("Admin can create Organizer or Judge accounts only.", 422);
  }

  if (
    password.length < 10 ||
    password.length > 128 ||
    !/[A-Za-z]/.test(password) ||
    !/[0-9]/.test(password)
  ) {
    throw httpError(
      "Password must be 10 to 128 characters and contain letters and numbers.",
      422
    );
  }

  const existing = await User.findOne({ normalizedEmail: email })
    .select("_id")
    .lean();

  if (existing) {
    throw httpError("An account with this email already exists.", 409);
  }

  const passwordHash = await bcrypt.hash(password, 12);

  try {
    const user = await User.create({
      name,
      email,
      normalizedEmail: email,
      passwordHash,
      role
    });

    return serializeUser(user);
  } catch (error) {
    if (error.code === 11000) {
      throw httpError("An account with this email already exists.", 409);
    }

    throw error;
  }
}

export async function listManagedUsers(query) {
  const search = String(query.search || "").trim();
  const role = String(query.role || "").trim();

  if (role && !ROLES.includes(role)) {
    throw httpError("Invalid user role filter.", 400);
  }

  const filter = {};

  if (role) filter.role = role;

  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const expression = new RegExp(escaped, "i");

    filter.$or = [
      { name: expression },
      { email: expression }
    ];
  }

  const users = await User.find(filter)
    .select("name email role university academicDivision createdAt")
    .sort({ name: 1, email: 1 })
    .lean();

  return {
    users: users.map(serializeUser),
    totalResults: users.length,
    filters: {
      search,
      role: role || null
    }
  };
}

export async function getAdminDashboard() {
  const festival = await Festival.findOne({ profileId: "P27" }).lean();

  if (!festival) {
    throw httpError("Festival configuration has not been created.", 503);
  }

  const [userCounts, events] = await Promise.all([
    User.aggregate([
      {
        $group: {
          _id: "$role",
          count: { $sum: 1 }
        }
      }
    ]),
    Event.find({})
      .select("publicationStatus openingAt closingAt")
      .lean()
  ]);

  const usersByRole = Object.fromEntries(
    ROLES.map((role) => [role, 0])
  );

  for (const item of userCounts) {
    usersByRole[item._id] = item.count;
  }

  const eventsByStatus = {
    Draft: 0,
    Published: 0
  };

  const eventsByState = {
    Upcoming: 0,
    Open: 0,
    Closed: 0
  };

  const clock = new Date(festival.festivalClockAt);

  for (const event of events) {
    eventsByStatus[event.publicationStatus] =
      (eventsByStatus[event.publicationStatus] || 0) + 1;

    if (event.publicationStatus === "Published") {
      const state = getEventState(event, clock);
      eventsByState[state] += 1;
    }
  }

  return {
    festival: {
      profileId: festival.profileId,
      title: festival.title,
      firstFestivalDate: festival.firstFestivalDate,
      festivalClockAt: festival.festivalClockAt,
      timezone: festival.timezone,
      datesLocked: Boolean(festival.datesLockedAt)
    },
    users: {
      total: Object.values(usersByRole).reduce((sum, count) => sum + count, 0),
      byRole: usersByRole
    },
    events: {
      total: events.length,
      byPublicationStatus: eventsByStatus,
      byRegistrationState: eventsByState
    }
  };
}
