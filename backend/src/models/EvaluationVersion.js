import mongoose from "mongoose";

const scoreSchema = new mongoose.Schema({
  design: { type: Number, min: 0, max: 100, validate: Number.isInteger },
  execution: { type: Number, min: 0, max: 100, validate: Number.isInteger },
  impact: { type: Number, min: 0, max: 100, validate: Number.isInteger }
}, { _id: false });

const evaluationVersionSchema = new mongoose.Schema({
  eventId: { type: mongoose.Schema.Types.ObjectId, ref: "Event", required: true },
  sessionId: { type: mongoose.Schema.Types.ObjectId, ref: "Session", required: true },
  entryId: { type: mongoose.Schema.Types.ObjectId, ref: "Entry", required: true },
  judgeId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  version: { type: Number, required: true, min: 1, validate: Number.isInteger },
  revision: { type: Number, required: true, default: 0, min: 0, validate: Number.isInteger },
  status: { type: String, enum: ["draft", "submitted"], default: "draft", required: true },
  scores: { type: scoreSchema, required: true, default: () => ({}) },
  submittedAt: { type: Date, default: null },
  submissionHash: { type: String, default: null, maxlength: 64 }
}, { timestamps: true });

evaluationVersionSchema.pre("validate", function () {
  if (this.status === "submitted") {
    for (const criterion of ["design", "execution", "impact"]) {
      const score = this.scores?.[criterion];
      if (!Number.isInteger(score) || score < 0 || score > 100) {
        this.invalidate("scores." + criterion, "Submitted scores must be whole numbers from 0 through 100.");
      }
    }
    if (!(this.submittedAt instanceof Date) || !this.submissionHash) {
      this.invalidate("submittedAt", "Submitted evaluations require a festival timestamp and content hash.");
    }
  }
});

evaluationVersionSchema.pre("save", async function () {
  if (!this.isNew) {
    const previous = await this.constructor.findById(this._id).select("status").lean();
    if (previous?.status === "submitted") {
      throw new Error("Submitted evaluation versions are immutable.");
    }
  }
});

for (const operation of ["updateOne", "updateMany", "findOneAndUpdate", "replaceOne", "deleteOne", "deleteMany", "findOneAndDelete"]) {
  evaluationVersionSchema.pre(operation, function () {
    throw new Error("Evaluation versions are append-only; use the draft service to edit a draft.");
  });
}

evaluationVersionSchema.index({ entryId: 1, judgeId: 1, version: 1 }, { unique: true, name: "judge_entry_evaluation_version" });
evaluationVersionSchema.index({ entryId: 1, judgeId: 1, status: 1, version: -1 }, { name: "current_judge_evaluation" });
evaluationVersionSchema.index({ entryId: 1, judgeId: 1 }, {
  unique: true,
  name: "one_open_evaluation_draft",
  partialFilterExpression: { status: "draft" }
});
evaluationVersionSchema.index({ eventId: 1, submittedAt: 1 }, { name: "event_first_evaluation_lock" });

export default mongoose.models.EvaluationVersion || mongoose.model("EvaluationVersion", evaluationVersionSchema);
