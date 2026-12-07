import mongoose from "mongoose";

const TenderDocumentSchema = new mongoose.Schema(
  {
    originalFileName: String,
    originalSize: Number,
    fileSize: Number,
    compressed: Boolean,
    tenderId: {
      type: String,
      required: true,
    },
    tenderNo: {
      type: String,
      default: "",
    },
    fileName: {
      type: String,
      required: true,
    },
    filePath: {
      type: String,
      required: true,
    },
    fileType: {
      type: String,
      required: true,
    },
    uploadedBy: {
      type: String,
    },
    orgId: {
      type: String,
      required: true,
    },
  },
  { timestamps: true },
);

TenderDocumentSchema.index({ orgId: 1, tenderId: 1 });

export default mongoose.models.TenderDocument ||
  mongoose.model("TenderDocument", TenderDocumentSchema);