import mongoose from "mongoose";

const venueSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, trim: true, uppercase: true, maxlength: 64 },
    name: {
      type: String,
      required: [true, "Venue name is required."],
      trim: true,
      minlength: 2,
      maxlength: 120
    },
    location: {
      type: String,
      required: [true, "Venue location is required."],
      trim: true,
      minlength: 2,
      maxlength: 250
    },
    capacity: {
      type: Number,
      required: [true, "Venue capacity is required."],
      min: 1,
      max: 10000,
      validate: {
        validator: Number.isInteger,
        message: "Venue capacity must be a whole number."
      }
    },
    facilities: {
      type: [{ type: String, trim: true, maxlength: 80 }],
      default: [],
      validate: {
        validator: (items) => Array.isArray(items) && items.length <= 30,
        message: "A venue cannot have more than 30 facilities."
      }
    },
    active: {
      type: Boolean,
      default: true,
      required: true
    },
    version: {
      type: Number,
      default: 0,
      min: 0,
      validate: { validator: Number.isInteger, message: "Venue version must be a whole number." },
      required: true
    }
  },
  { timestamps: true }
);

venueSchema.index({ code: 1 }, { unique: true, name: "unique_venue_code" });
venueSchema.index({ name: 1 }, { unique: true, name: "unique_venue_name" });
venueSchema.index({ active: 1, name: 1 }, { name: "active_venue_lookup" });

export default mongoose.models.Venue || mongoose.model("Venue", venueSchema);
