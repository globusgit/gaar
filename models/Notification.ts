import mongoose from "mongoose";

const NotificationSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
    },
    message: {
      type: String,
      required: true,
    },
    type: {
      type: String,
      enum: ["info", "success", "warning", "error"],
      default: "info",
    },
    // Per-user read/clear tracking. A notification can be personal (userId
    // set) or org-wide (orgId set, no userId, shared by everyone in the
    // org) — either way, "read" and "cleared" must be tracked per person,
    // not as a single flag on the document itself.
    readBy: {
      type: [String],
      default: [],
    },
    clearedBy: {
      type: [String],
      default: [],
    },
    orgId: {
      type: String,
    },
    userId: {
      type: String,
    },
  },
  { timestamps: true }
);

NotificationSchema.index({ userId: 1, createdAt: -1 });
NotificationSchema.index({ orgId: 1, createdAt: -1 });

export default mongoose.models.Notification ||
  mongoose.model("Notification", NotificationSchema);
  