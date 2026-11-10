import mongoose from "mongoose";

// Stores the actual bytes of every Fund Request document in MongoDB, so a document
// can be opened from any environment (production, localhost, another server) even
// when the local upload folder is missing, read-only or not shared.
// Each file is at most 500 KB after compression, far below MongoDB's 16 MB limit.
// (Same approach as EmployeePhoto.)
const FundRequestDocumentFileSchema = new mongoose.Schema(
  {
    orgId: { type: String, required: true },
    requestNo: { type: String, required: true },
    // Name of the file as stored on disk / in the URL: <uuid>-<original name>
    storedName: { type: String, required: true },
    contentType: { type: String, required: true },
    data: { type: Buffer, required: true, select: false },
  },
  { timestamps: true },
);

FundRequestDocumentFileSchema.index({ orgId: 1, requestNo: 1, storedName: 1 }, { unique: true });

export default mongoose.models.FundRequestDocumentFile ||
  mongoose.model("FundRequestDocumentFile", FundRequestDocumentFileSchema);