import dotenv from "dotenv";
import { fileURLToPath } from "node:url";

// Load the environment file from the backend directory.
const envFilePath = fileURLToPath(
  new URL("../../.env", import.meta.url)
);

dotenv.config({ path: envFilePath });

// Convert environment strings into validated boolean values.
function parseBoolean(value, key, defaultValue = false) {
  if (value === undefined || value === "") {
    return defaultValue;
  }

  const normalized = value.toLowerCase();

  if (["true", "1", "yes"].includes(normalized)) {
    return true;
  }

  if (["false", "0", "no"].includes(normalized)) {
    return false;
  }

  throw new Error(`${key} must be true or false.`);
}

const port = Number(process.env.PORT || 5000);

const sameSite = (
  process.env.SESSION_COOKIE_SAME_SITE || "lax"
).toLowerCase();

if (!["lax", "strict", "none"].includes(sameSite)) {
  throw new Error(
    "SESSION_COOKIE_SAME_SITE must be lax, strict, or none."
  );
}

export const env = Object.freeze({
  NODE_ENV: process.env.NODE_ENV || "development",

  PORT: port,

  MONGODB_URI: (process.env.MONGODB_URI || "").trim(),

  CLIENT_ORIGIN:
    process.env.CLIENT_ORIGIN || "http://localhost:5173",

  SESSION_NAME:
    process.env.SESSION_NAME || "festival.sid",

  SESSION_SECRET:
    process.env.SESSION_SECRET || "",

  SESSION_MAX_AGE_MS: Number(
    process.env.SESSION_MAX_AGE_MS || 86400000
  ),

  SESSION_COOKIE_SECURE: parseBoolean(
    process.env.SESSION_COOKIE_SECURE,
    "SESSION_COOKIE_SECURE",
    false
  ),

  SESSION_COOKIE_SAME_SITE: sameSite,

  TRUST_PROXY: parseBoolean(
    process.env.TRUST_PROXY,
    "TRUST_PROXY",
    false
  ),

  FESTIVAL_TIMEZONE:
    process.env.FESTIVAL_TIMEZONE || "Asia/Karachi"
});

// Validate required configuration before starting the server.
export function validateEnv() {
  const errors = [];

  if (!Number.isInteger(env.PORT) || env.PORT < 1 || env.PORT > 65535) {
    errors.push("PORT must be a valid port number.");
  }

  if (!env.MONGODB_URI) {
    errors.push(
      "MONGODB_URI is missing. Add your MongoDB Atlas URI to backend/.env."
    );
  } else if (!/^mongodb(\+srv)?:\/\//i.test(env.MONGODB_URI)) {
    errors.push(
      "MONGODB_URI must start with mongodb:// or mongodb+srv://."
    );
  }

  if (env.SESSION_SECRET.length < 32) {
    errors.push(
      "SESSION_SECRET must contain at least 32 characters."
    );
  }

  if (
    !Number.isSafeInteger(env.SESSION_MAX_AGE_MS) ||
    env.SESSION_MAX_AGE_MS <= 0
  ) {
    errors.push("SESSION_MAX_AGE_MS must be a positive integer.");
  }

  if (
    env.NODE_ENV === "production" &&
    !env.SESSION_COOKIE_SECURE
  ) {
    errors.push(
      "SESSION_COOKIE_SECURE must be true in production."
    );
  }

  if (
    env.SESSION_COOKIE_SAME_SITE === "none" &&
    !env.SESSION_COOKIE_SECURE
  ) {
    errors.push(
      "SameSite=None requires SESSION_COOKIE_SECURE=true."
    );
  }

  if (errors.length > 0) {
    throw new Error(
      `Environment configuration is invalid:\n- ${errors.join("\n- ")}`
    );
  }
}