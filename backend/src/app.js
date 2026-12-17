import judgeRoutes from "./routes/judgeRoutes.js";
import participantRoutes from "./routes/participantRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import publicEventRoutes from "./routes/publicEventRoutes.js";
import organizerRoutes from "./routes/organizerRoutes.js";
import festivalRoutes from "./routes/festivalRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import { csrfProtection } from "./middleware/csrf.js";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import session from "express-session";
import MongoStore from "connect-mongo";
import mongoose from "mongoose";

import { env } from "./config/env.js";
import healthRoutes from "./routes/healthRoutes.js";

// Create the Express application after MongoDB has connected.
export function createApp() {
  const app = express();

  // Do not disclose the Express framework through response headers.
  app.disable("x-powered-by");

  // Trust one reverse proxy only when explicitly configured.
  if (env.TRUST_PROXY) {
    app.set("trust proxy", 1);
  }

  // Apply standard HTTP security headers.
  app.use(helmet());

  // Allow requests only from the configured frontend origin.
  app.use(
    cors({
      origin: env.CLIENT_ORIGIN,
      credentials: true,
      methods: [
        "GET",
        "POST",
        "PUT",
        "PATCH",
        "DELETE",
        "OPTIONS"
      ],
      allowedHeaders: [
        "Content-Type",
        "X-CSRF-Token"
      ]
    })
  );

  // Parse incoming JSON request bodies.
  app.use(
    express.json({
      limit: "20kb"
    })
  );

  // Parse URL-encoded request bodies.
  app.use(
    express.urlencoded({
      extended: false,
      limit: "20kb"
    })
  );

  // Reuse the MongoDB connection already established by Mongoose.
  const sessionStore = MongoStore.create({
    client: mongoose.connection.getClient(),
    collectionName: "sessions",
    ttl: Math.floor(env.SESSION_MAX_AGE_MS / 1000)
  });

  // Configure server-side sessions.
  app.use(
    session({
      name: env.SESSION_NAME,
      secret: env.SESSION_SECRET,
      store: sessionStore,
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        secure:
          env.NODE_ENV === "production" ||
          env.SESSION_COOKIE_SECURE,
        sameSite: env.SESSION_COOKIE_SAME_SITE,
        maxAge: env.SESSION_MAX_AGE_MS
      }
    })
  );

  // API routes.
  app.use("/api", csrfProtection);
app.use("/api", healthRoutes);
app.use("/api", publicEventRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/participant", participantRoutes);
app.use("/api/judge", judgeRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/admin/festival", festivalRoutes);
app.use("/api/organizer", organizerRoutes);

  // Handle unknown API or application routes.
  app.use((req, res) => {
    return res.status(404).json({
      success: false,
      message: `Route not found: ${req.method} ${req.originalUrl}`
    });
  });

  // Centralized error handling.
  app.use((error, req, res, next) => {
    if (res.headersSent) {
      return next(error);
    }

    const statusCode =
      Number.isInteger(error.statusCode) &&
      error.statusCode >= 400 &&
      error.statusCode <= 599
        ? error.statusCode
        : 500;

    if (env.NODE_ENV !== "test") {
      console.error(error);
    }

    const message =
      statusCode === 500 && env.NODE_ENV === "production"
        ? "Internal server error."
        : error.message || "Something went wrong.";

    return res.status(statusCode).json({
      success: false,
      message
    });
  });

  return app;
}



