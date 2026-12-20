import mongoose from "mongoose";

const refundInstallmentSchema = new mongoose.Schema({
  entryId: { type: mongoose.Schema.Types.ObjectId, ref: "Entry", required: true, immutable: true },
  invoiceId: { type: mongoose.Schema.Types.ObjectId, ref: "Invoice", required: true, immutable: true },
  amountPaisa: { type: Number, required: true, min: 1, validate: Number.isInteger, immutable: true },
  transactionId: { type: String, required: true, trim: true, maxlength: 120, immutable: true },
  issuedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
  issuedAt: { type: Date, required: true, immutable: true }
}, { timestamps: true });

refundInstallmentSchema.index({ transactionId: 1 }, { unique: true, name: "unique_refund_transaction_id" });
refundInstallmentSchema.index({ entryId: 1, issuedAt: 1 }, { name: "entry_refund_history" });

export default mongoose.models.RefundInstallment || mongoose.model("RefundInstallment", refundInstallmentSchema);
