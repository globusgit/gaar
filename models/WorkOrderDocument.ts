// FILE PATH: gaar-production-main/models/WorkOrderDocument.ts
// (Replace/create this file with the full code below; remove this header line)

import mongoose from "mongoose";

const WorkOrderDocumentSchema = new mongoose.Schema(
  {
    originalFileName: String,
    originalSize: Number,
    fileSize: Number,
    compressed: Boolean,
    workOrderId: {
      type: String,
      required: true,
    },
    woNo: {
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

WorkOrderDocumentSchema.index({ orgId: 1, workOrderId: 1 });

export default mongoose.models.WorkOrderDocument ||
  mongoose.model("WorkOrderDocument", WorkOrderDocumentSchema);