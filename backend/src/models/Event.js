
import mongoose from "mongoose";

const eventSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: [true, "Event code is required."],
      trim: true,
      uppercase: true,
      immutable: true,
      match: [/^[A-Z0-9]+$/, "Event code must contain uppercase English letters and digits only."],
      maxlength: 30
    },
    title: {
      type: String,
      required: [true, "Event title is required."],
      trim: true,
      minlength: 1,
      maxlength: 150
    },
    description: {
      type: String,
      required: [true, "Event description is required."],
      trim: true,
      minlength: 1,
      maxlength: 5000
    },
    format: {
      type: String,
      required: [true, "Event format is required."],
      enum: ["Workshop", "Competition"]
    },
    // Optional poster image: an https URL or a site-relative path such as
    // /events/hackathon.svg. Null keeps the generic cover fallback.
    imageUrl: {
      type: String,
      trim: true,
      maxlength: 2048,
      default: null,
      validate: {
        validator: (value) =>
          value === null ||
          value === undefined ||
          value === "" ||
          (/^https:\/\/[^\s]+$/i.test(value) ||
            (/^\/(?!\/)[^\s]*$/.test(value))),
        message: "Event image must be an https URL or a site-relative path."
      }
    },
    capacity: {
      type: Number,
      required: [true, "Event capacity is required."],
      min: [1, "Capacity must be at least 1."],
      max: [24, "Capacity cannot exceed 24."],
      validate: {
        validator: Number.isInteger,
        message: "Capacity must be a whole number."
      }
    },

    // Legacy PKR field remains readable for Task 1/2 compatibility.
    fee: {
      type: Number,
      required: [true, "Event fee is required."],
      min: [0, "Fee cannot be negative."],
      max: [6000, "Fee cannot exceed PKR 6,000."],
      validate: {
        validator: Number.isInteger,
        message: "Fee must be a whole number."
      }
    },

    // Task 3 stores fees in paisa. Null remains valid for legacy events.
    feePaisa: {
      type: Number,
      min: 0,
      max: 600000,
      default: null,
      validate: {
        validator: (value) =>
          value === null ||
          value === undefined ||
          Number.isInteger(value),
        message: "Fee must be a whole number of paisa."
      }
    },

    openingAt: {
      type: Date,
      required: [true, "Opening time is required."]
    },
    closingAt: {
      type: Date,
      required: [true, "Closing time is required."]
    },
    registrationCount: {
      type: Number,
      default: 0,
      min: 0,
      required: true
    },

    // Task 2 coordination counters. Task 1 registrationCount remains intact.
    task2EntrySequence: {
      type: Number,
      default: 0,
      min: 0,
      required: true
    },
    task2Revision: {
      type: Number,
      default: 0,
      min: 0,
      required: true
    },

    organizerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Organizer ownership is required."],
      immutable: true
    },
    publicationStatus: {
      type: String,
      enum: ["Draft", "Published"],
      default: "Draft",
      required: true
    },
    publishedAt: {
      type: Date,
      default: null
    },
    cancelledAt: {
      type: Date,
      default: null
    },
    cancelledBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },
    cancellationReason: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: null
    },
    attendanceOpenedAt: {
      type: Date,
      default: null
    },
    attendanceOpenedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    }
  },
  { timestamps: true }
);

eventSchema.pre("validate", function () {
  if (
    this.openingAt instanceof Date &&
    this.closingAt instanceof Date &&
    !Number.isNaN(this.openingAt.getTime()) &&
    !Number.isNaN(this.closingAt.getTime()) &&
    this.openingAt >= this.closingAt
  ) {
    this.invalidate(
      "closingAt",
      "Event closing time must be later than opening time."
    );
  }

  if (this.publicationStatus === "Published" && !this.publishedAt) {
    this.publishedAt = new Date();
  }
});

eventSchema.index(
  { code: 1 },
  { unique: true, name: "unique_event_code" }
);
eventSchema.index(
  { organizerId: 1, title: 1 },
  { name: "organizer_event_title" }
);
eventSchema.index(
  { organizerId: 1, code: 1 },
  { name: "organizer_event_code" }
);
eventSchema.index(
  { publicationStatus: 1, openingAt: 1, closingAt: 1 },
  { name: "published_event_schedule" }
);
eventSchema.index(
  { cancelledAt: 1, publicationStatus: 1 },
  { name: "event_cancellation_lookup" }
);

export default mongoose.models.Event || mongoose.model("Event", eventSchema);
