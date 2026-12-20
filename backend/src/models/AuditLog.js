import mongoose from "mongoose";

const auditLogSchema = new mongoose.Schema({
  actorType: { type: String, enum: ["user", "system"], required: true, immutable: true },
  actorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, immutable: true },
  action: { type: String, required: true, trim: true, maxlength: 120, immutable: true },
  resourceType: { type: String, required: true, trim: true, maxlength: 100, immutable: true },
  resourceId: { type: String, required: true, trim: true, maxlength: 128, immutable: true },
  festivalTime: { type: Date, required: true, immutable: true },
  before: { type: mongoose.Schema.Types.Mixed, default: null, immutable: true },
  after: { type: mongoose.Schema.Types.Mixed, default: null, immutable: true },
  metadata: { type: mongoose.Schema.Types.Mixed, default: {}, immutable: true }
}, { timestamps: true });

auditLogSchema.pre("validate", function () {
  if (this.actorType === "user" && !this.actorId) this.invalidate("actorId", "User audit actions require an actor ID.");
  if (this.actorType === "system" && this.actorId) this.invalidate("actorId", "System audit actions cannot carry a user actor ID.");
});
auditLogSchema.pre("save", function () {
  if (!this.isNew) throw new Error("Audit logs are append-only.");
});
for (const operation of ["updateOne", "updateMany", "findOneAndUpdate", "replaceOne", "deleteOne", "deleteMany", "findOneAndDelete"]) {
  auditLogSchema.pre(operation, function () { throw new Error("Audit logs are append-only."); });
}
auditLogSchema.index({ festivalTime: -1, _id: -1 }, { name: "audit_chronological" });
auditLogSchema.index({ "metadata.eventId": 1, festivalTime: -1 }, { name: "audit_event_filter" });
auditLogSchema.index({ actorId: 1, festivalTime: -1 }, { name: "audit_actor_filter" });
auditLogSchema.index({ resourceType: 1, action: 1, festivalTime: -1 }, { name: "audit_action_filter" });

export default mongoose.models.AuditLog || mongoose.model("AuditLog", auditLogSchema);
