import mongoose from "mongoose";

const { Schema } = mongoose;
const rosterSnapshotSchema = new Schema({
  participantId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
  division: { type: String, enum: ["A", "B", "C"], required: true }
}, { _id: false });

const entrySchema = new Schema({
  eventId: { type: Schema.Types.ObjectId, ref: "Event", required: true, immutable: true },
  eventCode: { type: String, required: true, uppercase: true, trim: true, immutable: true },
  format: { type: String, required: true, enum: ["Workshop", "Competition"], immutable: true },
  teamId: { type: Schema.Types.ObjectId, ref: "Team", default: null, immutable: true },
  memberIds: {
    type: [{ type: Schema.Types.ObjectId, ref: "User" }], required: true,
    validate: { validator(value) {
      return Array.isArray(value) && value.length >= 1 && value.length <= 4
        && new Set(value.map(String)).size === value.length;
    }, message: "An entry must contain one to four distinct participants." },
    immutable: true
  },
  originalRoster: {
    type: [rosterSnapshotSchema], required: true,
    validate: { validator: (value) => Array.isArray(value) && value.length >= 1 && value.length <= 4 },
    immutable: true
  },
  originalCaptainId: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
  originalCaptainSnapshot: { type: rosterSnapshotSchema, required: true, immutable: true },
  submissionDivision: { type: String, enum: ["A", "B", "C"], required: true, immutable: true },
  divisionRankSnapshot: { type: Number, required: true, enum: [0, 1, 2], immutable: true },
  submittedAt: { type: Date, required: true, immutable: true },
  sequence: { type: Number, required: true, min: 1, immutable: true },
  status: { type: String, enum: ["confirmed", "waiting", "withdrawn", "expired"], required: true, default: "waiting" },
  active: { type: Boolean, required: true, default: true },
  confirmedAt: { type: Date, default: null },
  withdrawnAt: { type: Date, default: null },
  withdrawnBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  withdrawalReason: { type: String, trim: true, maxlength: 1000, default: null },
  expiredAt: { type: Date, default: null },
  idempotencyKey: { type: String, trim: true, maxlength: 128, default: null },
  lastChangeId: { type: String, default: null }
}, { timestamps: true });

entrySchema.pre("validate", function () {
  this.active = this.status === "confirmed" || this.status === "waiting";
  if (this.format === "Workshop" && this.memberIds?.length !== 1) this.invalidate("memberIds", "A Workshop entry must contain exactly one participant.");
  if (this.format === "Competition" && (this.memberIds?.length < 2 || this.memberIds?.length > 4)) this.invalidate("memberIds", "A Competition entry must contain two to four accepted members.");
  if (this.format === "Competition" && this.originalCaptainId
    && !this.memberIds?.some((id) => String(id) === String(this.originalCaptainId))) {
    this.invalidate("originalCaptainId", "The original captain must be part of the submitted roster.");
  }
  if (this.format === "Workshop" && this.teamId) this.invalidate("teamId", "Workshop entries cannot reference a team.");
  if (this.format === "Competition" && !this.teamId) this.invalidate("teamId", "Competition entries must reference their team.");
});

entrySchema.index({ eventId: 1, memberIds: 1 }, { unique: true, name: "unique_active_event_member_entry", partialFilterExpression: { active: true } });
entrySchema.index({ teamId: 1, submittedAt: -1 }, { name: "team_entry_history" });
entrySchema.index({ eventId: 1, status: 1, divisionRankSnapshot: 1, submittedAt: 1, sequence: 1 }, { name: "event_waiting_priority" });
entrySchema.index({ memberIds: 1, status: 1, confirmedAt: 1 }, { name: "participant_entry_history_allowance" });
entrySchema.index({ idempotencyKey: 1 }, { unique: true, name: "unique_entry_idempotency_key", partialFilterExpression: { idempotencyKey: { $type: "string" } } });
entrySchema.index({ eventId: 1, sequence: 1 }, { unique: true, name: "unique_event_entry_sequence" });

export default mongoose.models.Entry || mongoose.model("Entry", entrySchema);
