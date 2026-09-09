import mongoose from "mongoose";

const TransactionInfoSchema = new mongoose.Schema(
  {
    amount: {
      type: Number,
      required: true,
    },
    txnDate: {
      type: Date,
      required: true,
    },
    txnType: {
      type: String,
    },
    paidTo: {
      type: String,
      required: true,
    },
    entityType: {
      type: String,
    },
    entityId: {
      type: String,
    },
    txnNote: {
      type: String,
    },
    // ---- Cheque handling ----
    // Date the cheque was physically issued to the payee.
    issuedDate: {
      type: Date,
    },
    // Marks this cheque as a Post-Dated Cheque that must be approved/cleared
    // separately before the amount is treated as actually paid.
    isPDCheque: {
      type: Boolean,
      default: false,
    },
    // "Issued"  -> cheque handed over, amount NOT yet reflected as paid.
    // "Cleared" -> cheque has been approved/cleared, amount now counted as paid.
    chequeStatus: {
      type: String,
      enum: ["Issued", "Cleared"],
    },
    clearedDate: {
      type: Date,
    },
    clearedBy: {
      type: String,
    },
    orgId: {
      type: String,
      required: true,
    },
  },
  { timestamps: true },
);

TransactionInfoSchema.index({ orgId: 1, createdAt: -1 });
TransactionInfoSchema.index({ orgId: 1, type: 1 });
TransactionInfoSchema.index({ orgId: 1, chequeStatus: 1 });

export default mongoose.models.TransactionInfo ||
  mongoose.model("TransactionInfo", TransactionInfoSchema);