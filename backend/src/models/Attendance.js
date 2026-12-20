import mongoose from "mongoose";

const rosterMemberSchema = new mongoose.Schema({
  participantId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
  name: { type: String, required: true, trim: true, immutable: true },
  email: { type: String, required: true, trim: true, lowercase: true, immutable: true },
  division: { type: String, enum: ["A", "B", "C"], required: true, immutable: true },
  captain: { type: Boolean, required: true, immutable: true }
}, { _id: false });

const attendanceMarkSchema = new mongoose.Schema({
  participantId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
  status: { type: String, enum: ["unmarked", "present", "absent"], default: "unmarked", required: true }
}, { _id: false });

const attendanceSchema = new mongoose.Schema({
  eventId: { type: mongoose.Schema.Types.ObjectId, ref: "Event", required: true, immutable: true },
  entryId: { type: mongoose.Schema.Types.ObjectId, ref: "Entry", required: true, immutable: true },
  sessionId: { type: mongoose.Schema.Types.ObjectId, ref: "Session", required: true, immutable: true },
  venueId: { type: mongoose.Schema.Types.ObjectId, ref: "Venue", required: true, immutable: true },
  format: { type: String, enum: ["Workshop", "Competition"], required: true, immutable: true },
  sessionSnapshot: {
    startsAt: { type: Date, required: true, immutable: true },
    endsAt: { type: Date, required: true, immutable: true },
    venueName: { type: String, required: true, immutable: true },
    venueLocation: { type: String, required: true, immutable: true }
  },
  rosterSnapshot: { type: [rosterMemberSchema], required: true, immutable: true },
  attendanceMarks: { type: [attendanceMarkSchema], required: true },
  lockedAt: { type: Date, required: true, immutable: true },
  status: { type: String, enum: ["open", "finalized"], default: "open", required: true },
  finalizedAt: { type: Date, default: null },
  finalizedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  presentCount: { type: Number, default: 0, min: 0, validate: Number.isInteger },
  requiredPresentCount: { type: Number, default: 0, min: 0, validate: Number.isInteger },
  qualified: { type: Boolean, default: null },
  qualificationReason: { type: String, trim: true, maxlength: 500, default: null },
  version: { type: Number, default: 0, min: 0, validate: Number.isInteger, required: true }
}, { timestamps: true });

attendanceSchema.index({ entryId: 1 }, { unique: true, name: "one_attendance_record_per_entry" });
attendanceSchema.index({ eventId: 1, status: 1 }, { name: "event_attendance_status" });

export default mongoose.models.Attendance || mongoose.model("Attendance", attendanceSchema);
