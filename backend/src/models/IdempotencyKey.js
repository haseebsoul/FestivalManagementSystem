import mongoose from "mongoose";

const idempotencyKeySchema = new mongoose.Schema({
  operationType: { type: String, required: true, trim: true, maxlength: 100 },
  scope: { type: String, required: true, trim: true, maxlength: 160 },
  actorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  clientKey: { type: String, required: true, trim: true, maxlength: 128 },
  requestHash: { type: String, required: true, maxlength: 64 },
  response: { type: mongoose.Schema.Types.Mixed, required: true }
}, { timestamps: true });

idempotencyKeySchema.index(
  { operationType: 1, actorId: 1, clientKey: 1 },
  { unique: true, name: "unique_operation_actor_client_key" }
);
idempotencyKeySchema.index(
  { actorId: 1, clientKey: 1 },
  { unique: true, name: "unique_actor_client_key" }
);
idempotencyKeySchema.index({ createdAt: 1 }, { expireAfterSeconds: 86400, name: "idempotency_key_24h_ttl" });

export default mongoose.models.IdempotencyKey || mongoose.model("IdempotencyKey", idempotencyKeySchema);
