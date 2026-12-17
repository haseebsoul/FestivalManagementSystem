import mongoose from "mongoose";

const registrationSchema = new mongoose.Schema(
  {
    participantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true
    },
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Event",
      required: true,
      immutable: true
    },
    registeredAt: {
      type: Date,
      default: Date.now,
      immutable: true
    }
  },
  { timestamps: true }
);

registrationSchema.index(
  { participantId: 1, eventId: 1 },
  { unique: true, name: "unique_participant_event_registration" }
);

registrationSchema.index({ eventId: 1, registeredAt: 1 });

export default mongoose.model("Registration", registrationSchema);
