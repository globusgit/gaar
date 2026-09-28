import mongoose from "mongoose";

const taskVerticalSchema = new mongoose.Schema({
  orgId: { type: String, required: true },
  name: { type: String, required: true, trim: true },
}, { timestamps: true });

taskVerticalSchema.index({ orgId: 1, name: 1 }, { unique: true });

export default mongoose.models.TaskVertical || mongoose.model("TaskVertical", taskVerticalSchema);
