import mongoose from "mongoose";
import { TASK_SOURCES } from "./Task";

const taskTypeSchema = new mongoose.Schema({
  orgId: { type: String, required: true },
  taskSource: { type: String, enum: TASK_SOURCES, required: true },
  taskVertical: { type: String, trim: true },
  name: { type: String, required: true, trim: true },
}, { timestamps: true });

taskTypeSchema.index({ orgId: 1, taskSource: 1, taskVertical: 1, name: 1 }, { unique: true });

export default mongoose.models.TaskType || mongoose.model("TaskType", taskTypeSchema);
