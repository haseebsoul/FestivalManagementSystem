import { env } from "../config/env.js";
import { createCsrfToken } from "../middleware/csrf.js";
import {
  authenticateUser,
  publicUser,
  registerParticipant
} from "../services/authService.js";

function regenerateSession(req) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((error) => {
      if (error) reject(error);
      else resolve();
    });
  });
}

function saveSession(req) {
  return new Promise((resolve, reject) => {
    req.session.save((error) => {
      if (error) reject(error);
      else resolve();
    });
  });
}

function destroySession(req) {
  return new Promise((resolve, reject) => {
    req.session.destroy((error) => {
      if (error) reject(error);
      else resolve();
    });
  });
}

export async function getCsrfToken(req, res) {
  req.session.csrfToken = createCsrfToken();
  await saveSession(req);

  res.json({
    success: true,
    csrfToken: req.session.csrfToken
  });
}

export async function register(req, res) {
  try {
    const user = await registerParticipant(req.body);

    res.status(201).json({
      success: true,
      message: "Participant account created successfully.",
      user: publicUser(user)
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists."
      });
    }

    throw error;
  }
}

export async function login(req, res) {
  const user = await authenticateUser(
    req.body.email,
    req.body.password
  );

  if (!user) {
    return res.status(401).json({
      success: false,
      message: "Invalid email or password."
    });
  }

  await regenerateSession(req);

  req.session.userId = user._id.toString();
  req.session.csrfToken = createCsrfToken();

  await saveSession(req);

  res.json({
    success: true,
    message: "Signed in successfully.",
    csrfToken: req.session.csrfToken,
    user: publicUser(user)
  });
}

export async function logout(req, res) {
  await destroySession(req);

  res.clearCookie(env.SESSION_NAME, {
    httpOnly: true,
    secure: env.NODE_ENV === "production" || env.SESSION_COOKIE_SECURE,
    sameSite: env.SESSION_COOKIE_SAME_SITE,
    path: "/"
  });

  res.json({
    success: true,
    message: "Signed out successfully."
  });
}

export function getCurrentUser(req, res) {
  res.json({
    success: true,
    user: publicUser(req.user)
  });
}
