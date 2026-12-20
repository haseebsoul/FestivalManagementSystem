import mongoose from "mongoose";

const { Schema } = mongoose;

const sessionSchema = new Schema(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: "Event",
      required: true,
      immutable: true
    },
    venueId: {
      type: Schema.Types.ObjectId,
      ref: "Venue",
      required: true
    },
    startsAt: {
      type: Date,
      required: true
    },
    endsAt: {
      type: Date,
      required: true
    },
    assignedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    version: {
      type: Number,
      default: 0,
      min: 0,
      validate: { validator: Number.isInteger, message: "Session version must be a whole number." },
      required: true
    }
  },
  { timestamps: true }
);

sessionSchema.pre("validate", function () {
  if (
    this.startsAt instanceof Date &&
    this.endsAt instanceof Date &&
    !Number.isNaN(this.startsAt.getTime()) &&
    !Number.isNaN(this.endsAt.getTime()) &&
    this.startsAt >= this.endsAt
  ) {
    this.invalidate("endsAt", "Session end time must be later than its start time.");
  }
});

sessionSchema.index({ eventId: 1 }, { unique: true, name: "one_session_per_event" });
sessionSchema.index({ venueId: 1, startsAt: 1, endsAt: 1 }, { name: "venue_session_overlap_lookup" });
sessionSchema.index({ startsAt: 1, endsAt: 1 }, { name: "festival_program_time_lookup" });

const idempotencySchema = new Schema(
  {
    key: {
      type: String,
      required: true,
      trim: true,
      maxlength: 128
    },
    actorId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    operation: {
      type: String,
      enum: ["schedule", "move"],
      required: true
    },
    requestHash: {
      type: String,
      required: true,
      maxlength: 64
    },
    response: {
      type: Schema.Types.Mixed,
      required: true
    }
  },
  { timestamps: true }
);

idempotencySchema.index(
  { key: 1 },
  { unique: true, name: "unique_schedule_idempotency_key" }
);
idempotencySchema.index({ createdAt: 1 }, { expireAfterSeconds: 86400, name: "schedule_idempotency_24h_ttl" });

export const ScheduleIdempotency =
  mongoose.models.ScheduleIdempotency ||
  mongoose.model("ScheduleIdempotency", idempotencySchema);

export default mongoose.models.Session || mongoose.model("Session", sessionSchema);
