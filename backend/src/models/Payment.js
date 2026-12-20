import mongoose from "mongoose";

const paymentSchema = new mongoose.Schema({
  entryId: { type: mongoose.Schema.Types.ObjectId, ref: "Entry", required: true, immutable: true },
  invoiceId: { type: mongoose.Schema.Types.ObjectId, ref: "Invoice", required: true, immutable: true },
  amountPaisa: { type: Number, required: true, min: 1, validate: Number.isInteger, immutable: true },
  reference: { type: String, required: true, trim: true, maxlength: 120, immutable: true },
  normalizedReference: { type: String, required: true, trim: true, lowercase: true, maxlength: 120, immutable: true },
  status: { type: String, enum: ["pending", "verified", "rejected", "void"], default: "pending", required: true },
  submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
  submittedAt: { type: Date, default: null, immutable: true },
  verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  verifiedAt: { type: Date, default: null },
  rejectedAt: { type: Date, default: null },
  voidedAt: { type: Date, default: null },
  rejectionReason: { type: String, trim: true, maxlength: 1000, default: null },
  version: { type: Number, default: 0, min: 0, validate: Number.isInteger, required: true }
}, { timestamps: true });

paymentSchema.index({ normalizedReference: 1 }, { unique: true, name: "globally_unique_payment_reference" });
paymentSchema.index({ entryId: 1, status: 1 }, {
  unique: true,
  name: "one_pending_payment_per_entry",
  partialFilterExpression: { status: "pending" }
});
paymentSchema.index({ status: 1, createdAt: 1 }, { name: "payment_verification_queue" });
paymentSchema.index({ entryId: 1, createdAt: 1 }, { name: "entry_payment_history" });

export default mongoose.models.Payment || mongoose.model("Payment", paymentSchema);
