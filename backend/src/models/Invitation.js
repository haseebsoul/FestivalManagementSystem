import mongoose from "mongoose";

const { Schema } = mongoose;

const invitationSchema = new Schema({
  teamId: { type: Schema.Types.ObjectId, ref: "Team", required: true, immutable: true },
  eventId: { type: Schema.Types.ObjectId, ref: "Event", required: true, immutable: true },
  eventCode: { type: String, required: true, uppercase: true, trim: true, immutable: true },
  senderId: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
  recipientId: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
  recipientEmail: { type: String, required: true, trim: true, lowercase: true, maxlength: 254, immutable: true },
  tokenHash: { type: String, required: true, select: false, immutable: true },
  status: { type: String, enum: ["pending", "accepted", "declined", "revoked", "expired"], default: "pending", required: true },
  createdAt: { type: Date, required: true, default: Date.now, immutable: true },
  expiresAt: { type: Date, required: true, immutable: true },
  acceptedAt: { type: Date, default: null },
  declinedAt: { type: Date, default: null },
  revokedAt: { type: Date, default: null },
  expiredAt: { type: Date, default: null },
  outcomeActorId: { type: Schema.Types.ObjectId, ref: "User", default: null },
  emailDeliveryStatus: { type: String, enum: ["queued", "sent", "failed", "not-configured"], default: "queued", required: true },
  emailLastErrorCode: { type: String, maxlength: 80, default: null }
}, { timestamps: true });

invitationSchema.index({ tokenHash: 1 }, { unique: true, name: "unique_invitation_token_hash" });
invitationSchema.index({ teamId: 1, recipientId: 1 }, {
  unique: true, name: "one_pending_invitation_per_team_recipient",
  partialFilterExpression: { status: "pending" }
});
invitationSchema.index({ recipientId: 1, status: 1, createdAt: -1 }, { name: "received_invitation_lookup" });
invitationSchema.index({ senderId: 1, status: 1, createdAt: -1 }, { name: "sent_invitation_lookup" });
invitationSchema.index({ eventId: 1, recipientId: 1, status: 1 }, { name: "competition_recipient_invitation_sweep" });

export default mongoose.models.Invitation || mongoose.model("Invitation", invitationSchema);
