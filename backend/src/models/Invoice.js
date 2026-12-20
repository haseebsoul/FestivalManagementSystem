import mongoose from "mongoose";

const invoiceSchema = new mongoose.Schema({
  entryId: { type: mongoose.Schema.Types.ObjectId, ref: "Entry", required: true, immutable: true },
  eventId: { type: mongoose.Schema.Types.ObjectId, ref: "Event", required: true, immutable: true },
  memberId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
  basePaisa: { type: Number, required: true, min: 0, validate: Number.isInteger, immutable: true },
  discountPaisa: { type: Number, required: true, min: 0, validate: Number.isInteger, immutable: true },
  totalPaisa: { type: Number, required: true, min: 0, validate: Number.isInteger, immutable: true },
  status: { type: String, enum: ["pending", "settled", "void"], default: "pending", required: true },
  confirmedAt: { type: Date, required: true, immutable: true },
  earlyBirdEligible: { type: Boolean, required: true, immutable: true },
  settledAt: { type: Date, default: null },
  refundEntitlementPaisa: { type: Number, default: 0, min: 0, validate: Number.isInteger },
  refundedPaisa: { type: Number, default: 0, min: 0, validate: Number.isInteger },
  withdrawalType: { type: String, enum: ["voluntary", "organizer", "admin", "cancellation", null], default: null },
  withdrawnAt: { type: Date, default: null },
  voidReason: { type: String, trim: true, maxlength: 1000, default: null },
  version: { type: Number, default: 0, min: 0, validate: Number.isInteger, required: true }
}, { timestamps: true });

invoiceSchema.index({ entryId: 1 }, { unique: true, name: "one_invoice_per_entry" });
invoiceSchema.index({ eventId: 1, status: 1, createdAt: 1 }, { name: "event_invoice_status" });

export default mongoose.models.Invoice || mongoose.model("Invoice", invoiceSchema);
