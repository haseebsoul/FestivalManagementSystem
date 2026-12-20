import mongoose from "mongoose";

const { Schema } = mongoose;

const notificationSchema = new Schema({
  recipientId: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
  eventId: { type: Schema.Types.ObjectId, ref: "Event", default: null, immutable: true },
  eventCode: { type: String, default: null, uppercase: true, trim: true, immutable: true },
  entryId: { type: Schema.Types.ObjectId, ref: "Entry", default: null, immutable: true },
  teamId: { type: Schema.Types.ObjectId, ref: "Team", default: null, immutable: true },
  changeId: { type: String, required: true, immutable: true },
  dedupeKey: { type: String, required: true, immutable: true },
  action: {
    type: String,
    enum: ["invited", "invitation-revoked", "invitation-accepted", "invitation-declined",
      "invitation-expired", "confirmed", "waiting", "promoted", "withdrawn", "expired", "scheduled", "rescheduled", "results-published", "appeal-ruled"],
    required: true, immutable: true
  },
  reason: { type: String, trim: true, maxlength: 1000, default: null, immutable: true },
  title: { type: String, required: true, trim: true, maxlength: 160, immutable: true },
  message: { type: String, required: true, trim: true, maxlength: 1000, immutable: true },
  readAt: { type: Date, default: null }
}, { timestamps: true });

notificationSchema.index({ dedupeKey: 1 }, { unique: true, name: "unique_notice_per_change_recipient" });
notificationSchema.index({ recipientId: 1, createdAt: -1 }, { name: "recipient_notice_inbox" });
notificationSchema.index({ recipientId: 1, readAt: 1, createdAt: -1 }, { name: "recipient_unread_notice_count" });

export default mongoose.models.Notification || mongoose.model("Notification", notificationSchema);
