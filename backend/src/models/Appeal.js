import mongoose from "mongoose";

const appealSchema = new mongoose.Schema({
  eventId: { type: mongoose.Schema.Types.ObjectId, ref: "Event", required: true, immutable: true },
  entryId: { type: mongoose.Schema.Types.ObjectId, ref: "Entry", required: true, immutable: true },
  captainId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
  criterion: { type: String, enum: ["design", "execution", "impact"], required: true, immutable: true },
  challengeReason: { type: String, required: true, trim: true, minlength: 1, maxlength: 2000, immutable: true },
  firstPublicationAt: { type: Date, required: true, immutable: true },
  submittedAt: { type: Date, required: true, immutable: true },
  publicationVersionAtSubmission: { type: Number, required: true, min: 1, validate: Number.isInteger, immutable: true },
  reviewedPublicationVersion: { type: Number, required: true, min: 1, validate: Number.isInteger },
  lastReviewedAt: { type: Date, default: null },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  status: { type: String, enum: ["pending", "accepted", "rejected"], default: "pending", required: true },
  decidedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  decidedAt: { type: Date, default: null },
  decisionReason: { type: String, trim: true, maxlength: 1000, default: null },
  replacementScore: { type: Number, min: 0, max: 100, validate: value => value === null || Number.isInteger(value), default: null },
  resultingPublicationVersion: { type: Number, min: 1, validate: value => value === null || Number.isInteger(value), default: null }
}, { timestamps: true });

appealSchema.index({ eventId: 1, entryId: 1, criterion: 1 }, { unique: true, name: "one_appeal_per_criterion_per_team_event" });
appealSchema.index({ status: 1, submittedAt: 1 }, { name: "appeal_admin_queue" });
appealSchema.index({ captainId: 1, submittedAt: -1 }, { name: "captain_appeal_history" });

export default mongoose.models.Appeal || mongoose.model("Appeal", appealSchema);
