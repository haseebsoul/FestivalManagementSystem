import mongoose from "mongoose";

const festivalSchema = new mongoose.Schema(
  {
    profileId: {
      type: String,
      required: true,
      immutable: true,
      default: "P27"
    },

    title: {
      type: String,
      required: [true, "Festival title is required."],
      trim: true,
      minlength: 1,
      maxlength: 200
    },

    // Pakistan-local midnight stored as a UTC instant.
    firstFestivalDate: {
      type: Date,
      required: [true, "First festival date is required."]
    },

    // Authoritative festival clock.
    festivalClockAt: {
      type: Date,
      required: [true, "Festival clock is required."]
    },

    task3ScheduleRevision: {
      type: Number,
      default: 0,
      min: 0,
      validate: { validator: Number.isInteger, message: "Schedule revision must be a whole number." }
    },

    timezone: {
      type: String,
      required: true,
      enum: ["Asia/Karachi"],
      default: "Asia/Karachi"
    },

    // Permanently set when the first event is published.
    datesLockedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

festivalSchema.index(
  { profileId: 1 },
  { unique: true, name: "unique_festival_profile" }
);

const Festival = mongoose.model("Festival", festivalSchema);

export default Festival;