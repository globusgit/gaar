import mongoose from "mongoose";

export const TASK_STATUSES = [
  "New",
  "Assigned",
  "In Progress",
  "Done",
  "Suspended",
  "Rejected",
] as const;

export const TASK_CLOSED_STATUSES = ["Done", "Rejected"] as const;

export const TASK_SOURCES = ["Accounting", "Sales", "IT", "Project", "Internal", "Personal"] as const;

const referenceSchema = new mongoose.Schema(
  {
    number: { type: String, trim: true },
    description: { type: String, trim: true },
    vertical: { type: String, trim: true },
    subVertical: { type: String, trim: true },
    status: { type: String, trim: true },
    state: { type: String, trim: true },
  },
  { _id: false },
);

const noteSchema = new mongoose.Schema(
  {
    text: { type: String, required: true, trim: true },
    authorEmpId: { type: String, required: true },
    authorName: { type: String, trim: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true },
);

const taskSchema = new mongoose.Schema(
  {
    taskId: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    status: { type: String, enum: TASK_STATUSES, default: "New" },
    taskSource: { type: String, enum: TASK_SOURCES },
    taskVertical: { type: String, trim: true },
    taskType: { type: String, trim: true },
    subTaskType: { type: String, trim: true },
    createdBy: { type: mongoose.Types.ObjectId, ref: "User", required: true },
    createdByEmpId: { type: String, required: true },
    assignedTo: [{ type: mongoose.Types.ObjectId, ref: "User" }],
    assignedToEmpIds: [{ type: String }],
    assignedBy: { type: mongoose.Types.ObjectId, ref: "User" },
    assignedByEmpId: { type: String },
    assignedAt: { type: Date },
    endDate: { type: Date },
    endTime: { type: String, trim: true },
    projectNo: { type: referenceSchema, default: undefined },
    workOrderNo: { type: referenceSchema, default: undefined },
    tenderNo: { type: referenceSchema, default: undefined },
    completedDate: { type: Date },
    closedAt: { type: Date },
    notes: { type: [noteSchema], default: [] },
    orgId: { type: String, required: true },
  },
  { timestamps: true },
);

taskSchema.index({ orgId: 1, taskId: 1 }, { unique: true });
taskSchema.index({ orgId: 1, status: 1 });
taskSchema.index({ orgId: 1, assignedToEmpIds: 1 });
taskSchema.index({ orgId: 1, createdByEmpId: 1 });

export default mongoose.models.Task || mongoose.model("Task", taskSchema);
