import mongoose from "mongoose";

const resultSchema = new mongoose.Schema({
  entryId: { type: mongoose.Schema.Types.ObjectId, ref: "Entry", required: true },
  teamId: { type: mongoose.Schema.Types.ObjectId, ref: "Team", default: null },
  eventCode: { type: String, required: true, trim: true, uppercase: true },
  roster: [{
    participantId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    name: { type: String, required: true },
    division: { type: String, enum: ["A", "B", "C"], required: true },
    captain: { type: Boolean, required: true }
  }],
  qualified: { type: Boolean, required: true },
  exclusionReason: { type: String, default: null },
  rank: { type: Number, default: null, min: 1, validate: value => value === null || Number.isInteger(value) },
  submissionSequence: { type: Number, required: true, min: 1, validate: Number.isInteger },
  designAverage: { type: Number, default: null },
  executionAverage: { type: Number, default: null },
  impactAverage: { type: Number, default: null },
  weightedTotal: { type: Number, default: null },
  displayedDesign: { type: Number, default: null },
  displayedExecution: { type: Number, default: null },
  displayedImpact: { type: Number, default: null },
  displayedTotal: { type: Number, default: null }
}, { _id: false });

const publicationVersionSchema = new mongoose.Schema({
  eventId: { type: mongoose.Schema.Types.ObjectId, ref: "Event", required: true },
  version: { type: Number, required: true, min: 1, validate: Number.isInteger },
  reason: { type: String, enum: ["initial", "appeal_accepted"], required: true },
  publishedAt: { type: Date, required: true },
  publishedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  results: { type: [resultSchema], required: true }
}, { timestamps: true });

publicationVersionSchema.pre("save", function () {
  if (!this.isNew) throw new Error("Publication versions are immutable.");
});
for (const operation of ["updateOne", "updateMany", "findOneAndUpdate", "replaceOne", "deleteOne", "deleteMany", "findOneAndDelete"]) {
  publicationVersionSchema.pre(operation, function () {
    throw new Error("Publication versions are immutable.");
  });
}
publicationVersionSchema.index({ eventId: 1, version: 1 }, { unique: true, name: "event_publication_version" });
publicationVersionSchema.index({ eventId: 1, publishedAt: 1 }, { name: "event_publication_history" });

export default mongoose.models.PublicationVersion || mongoose.model("PublicationVersion", publicationVersionSchema);
