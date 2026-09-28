import mongoose from "mongoose";
import { TASK_SOURCES } from "./Task";

const subTaskTypeSchema = new mongoose.Schema({
  orgId: { type: String, required: true },
  taskSource: { type: String, enum: TASK_SOURCES, required: true },
  taskVertical: { type: String, trim: true },
  taskType: { type: String, required: true, trim: true },
  name: { type: String, required: true, trim: true },
}, { timestamps: true });

subTaskTypeSchema.index({ orgId: 1, taskSource: 1, taskVertical: 1, taskType: 1, name: 1 }, { unique: true });

export default mongoose.models.SubTaskType || mongoose.model("SubTaskType", subTaskTypeSchema);
