import mongoose from "mongoose";
import { connectDB } from "@/lib/mongoose";
import Task from "@/models/Task";
import { requireAuth, requireOrgScope } from "@/lib/apiGuard";
import { resolveEmployeeName, scopedTask } from "../../_lib/tasks";

export async function POST(request, { params }) {
  try {
    await connectDB();
    const token = await requireAuth(request);
    if (token instanceof Response) return token;

    const scope = await requireOrgScope(request, null, token.orgId);
    if (scope instanceof Response) return scope;

    const identity = token;
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const text = String(body.text || "").trim();
    if (!text) return Response.json({ message: "Note text is required." }, { status: 400 });
    if (text.length > 4000) return Response.json({ message: "Note is too long (4000 characters max)." }, { status: 400 });

    // Access check only (task must exist in this org and be visible to the user).
    let task;
    try {
      task = await scopedTask(id, identity);
    } catch (accessError) {
      const message = accessError?.message || "Unable to access task.";
      const status = message.includes("not allowed") ? 403 : message.includes("not found") ? 404 : 400;
      return Response.json({ message }, { status });
    }

    const empId = identity.username || identity.empId;
    if (!empId) return Response.json({ message: "Unable to identify the current user." }, { status: 401 });
    const authorName = await resolveEmployeeName(identity.orgId, empId);

    const note = {
      _id: new mongoose.Types.ObjectId(),
      text,
      authorEmpId: empId,
      authorName: authorName || empId,
      createdAt: new Date(),
    };

    // Append only the note with an atomic $push. Saving the whole task document
    // (task.save()) re-validates every field of the task and made adding a note
    // fail for tasks that fail validation on any unrelated field.
    const result = await Task.updateOne(
      { _id: task._id, orgId: identity.orgId },
      { $push: { notes: note } },
    );
    if (!result.matchedCount) {
      return Response.json({ message: "Task not found." }, { status: 404 });
    }

    return Response.json({ message: "Note added.", note }, { status: 201 });
  } catch (error) {
    console.error("Task note error:", error);
    return Response.json({ message: error?.message || "Unable to add note." }, { status: 500 });
  }
}