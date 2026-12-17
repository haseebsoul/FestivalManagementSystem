import bcrypt from "bcryptjs";
import User from "../models/User.js";

const SALT_ROUNDS = 12;

export function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

export async function registerParticipant(data) {
  const email = normalizeEmail(data.email);

  const existingUser = await User.findOne({ normalizedEmail: email });

  if (existingUser) {
    const error = new Error("An account with this email already exists.");
    error.statusCode = 409;
    throw error;
  }

  const passwordHash = await bcrypt.hash(data.password, SALT_ROUNDS);

  const user = await User.create({
    name: data.name.trim(),
    email,
    passwordHash,
    role: "participant",
    university: data.university.trim(),
    academicDivision: data.academicDivision
  });

  return user;
}

export async function authenticateUser(email, password) {
  const normalizedEmail = normalizeEmail(email);

  const user = await User.findOne({
    normalizedEmail
  }).select("+passwordHash +normalizedEmail");

  if (!user) {
    return null;
  }

  const passwordMatches = await bcrypt.compare(
    password,
    user.passwordHash
  );

  if (!passwordMatches) {
    return null;
  }

  return user;
}

export function publicUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    university: user.university,
    academicDivision: user.academicDivision
  };
}