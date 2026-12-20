import judgeRoutes from "./routes/judgeRoutes.js";
import participantRoutes from "./routes/participantRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import publicEventRoutes from "./routes/publicEventRoutes.js";
import organizerRoutes from "./routes/organizerRoutes.js";
import festivalRoutes from "./routes/festivalRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import task2TeamRoutes from "./routes/task2/teamRoutes.js";
import task2InvitationRoutes from "./routes/task2/invitationRoutes.js";
import task2EntryRoutes from "./routes/task2/entryRoutes.js";
import task2NotificationRoutes from "./routes/task2/notificationRoutes.js";
import task2OrganizerEntryRoutes from "./routes/task2/organizerEntryRoutes.js";
import task3SchedulingRoutes from "./routes/task3/schedulingRoutes.js";
import task3BillingRoutes from "./routes/task3/billingRoutes.js";
import task3SettlementRoutes from "./routes/task3/settlementTask3Routes.js";
import task3AttendanceRoutes from "./routes/task3/attendanceRoutes.js";
import task3JudgeRoutes from "./routes/task3/judgeRoutes.js";
import task3CancellationRoutes from "./routes/task3/cancellationRoutes.js";
import task3EvaluationRoutes from "./routes/task3/evaluationRoutes.js";
import task3AppealAuditRoutes from "./routes/task3/appealAuditRoutes.js";
import { csrfProtection } from "./middleware/csrf.js";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import session from "express-session";
import MongoStore from "connect-mongo";
import mongoose from "mongoose";
import { env } from "./config/env.js";
import healthRoutes from "./routes/healthRoutes.js";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  if (env.TRUST_PROXY) app.set("trust proxy", 1);
  app.use(helmet());
  app.use(cors({
    origin: env.CLIENT_ORIGIN,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "X-CSRF-Token", "Idempotency-Key"]
  }));
  app.use(express.json({ limit: "20kb" }));
  app.use(express.urlencoded({ extended: false, limit: "20kb" }));

  const sessionStore = MongoStore.create({
    client: mongoose.connection.getClient(),
    collectionName: "web_sessions",
    ttl: Math.floor(env.SESSION_MAX_AGE_MS / 1000)
  });
  app.use(session({
    name: env.SESSION_NAME,
    secret: env.SESSION_SECRET,
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: env.NODE_ENV === "production" || env.SESSION_COOKIE_SECURE,
      sameSite: env.SESSION_COOKIE_SAME_SITE,
      maxAge: env.SESSION_MAX_AGE_MS
    }
  }));

  app.use("/api", csrfProtection);
  app.use("/api", healthRoutes);
  app.use("/api", publicEventRoutes);
  app.use("/api/admin", adminRoutes);
  app.use("/api/participant", participantRoutes);
  app.use("/api/participant/task2", task2EntryRoutes);
  app.use("/api/participant/task2/teams", task2TeamRoutes);
  app.use("/api/participant/task2/invitations", task2InvitationRoutes);
  app.use("/api/participant/task2/notifications", task2NotificationRoutes);
  app.use("/api/judge", judgeRoutes);
  app.use("/api/auth", authRoutes);
  app.use("/api/admin/festival", festivalRoutes);
  app.use("/api/organizer", organizerRoutes);
  app.use("/api/organizer/task2", task2OrganizerEntryRoutes);
  app.use("/api/task3/scheduling", task3SchedulingRoutes);
  app.use("/api/task3/billing", task3BillingRoutes);
  app.use("/api/task3/settlement", task3SettlementRoutes);
  app.use("/api/task3/attendance", task3AttendanceRoutes);
  app.use("/api/task3/judges", task3JudgeRoutes);
  app.use("/api/task3/cancellations", task3CancellationRoutes);
  app.use("/api/task3/evaluations", task3EvaluationRoutes);
  app.use("/api/task3", task3AppealAuditRoutes);

  app.use((req, res) => {
    const message = "Route not found: " + req.method + " " + req.originalUrl;
    return res.status(404).json({ success: false, message, error: { code: "ROUTE_NOT_FOUND", message, details: null } });
  });

  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    // Map database/client errors that carry no HTTP status to documented
    // client errors instead of leaking a raw 500.
    if (!error.statusCode && (error.code === 11000 || error.code === 11001)) {
      error.statusCode = 409;
      error.code = "CONFLICT";
      error.message = "The request conflicts with an existing record.";
    } else if (!error.statusCode && error.name === "ValidationError") {
      error.statusCode = 422;
      error.code = "INVALID_INPUT";
    } else if (!error.statusCode && error.name === "CastError") {
      error.statusCode = 400;
      error.code = "INVALID_INPUT";
      error.message = "An identifier in the request is invalid.";
    }
    const statusCode = Number.isInteger(error.statusCode) && error.statusCode >= 400 && error.statusCode <= 599
      ? error.statusCode : 500;
    if (env.NODE_ENV !== "test") console.error(error);
    const message = statusCode === 500 && env.NODE_ENV === "production"
      ? "Internal server error." : error.message || "Something went wrong.";
    const payload = {
      success: false, message,
      error: {
        code: typeof error.code === "string" && error.code.trim() ? error.code : (statusCode >= 500 ? "INTERNAL_ERROR" : "REQUEST_ERROR"),
        message, details: error.details ?? null
      }
    };
    if (error.errors) payload.errors = error.errors;
    return res.status(statusCode).json(payload);
  });
  return app;
}
