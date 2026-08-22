import mongoose from "mongoose";

const EmployeePhotoSchema = new mongoose.Schema(
  {
    orgId: { type: String, required: true },
    fileName: { type: String, required: true },
    contentType: { type: String, required: true },
    data: { type: Buffer, required: true, select: false },
  },
  { timestamps: true },
);

EmployeePhotoSchema.index({ orgId: 1, fileName: 1 }, { unique: true });

export default mongoose.models.EmployeePhoto ||
  mongoose.model("EmployeePhoto", EmployeePhotoSchema);
