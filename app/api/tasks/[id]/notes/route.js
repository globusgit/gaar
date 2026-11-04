import { connectDB } from "@/lib/mongoose";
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
    const body = await request.json();
    const text = String(body.text || "").trim();
    if (!text) return Response.json({ message: "Note text is required." }, { status: 400 });
    if (text.length > 4000) return Response.json({ message: "Note is too long (4000 characters max)." }, { status: 400 });

    const task = await scopedTask(id, identity);
    const empId = identity.empId || identity.username;
    const authorName = await resolveEmployeeName(identity.orgId, empId);

    task.notes.push({
      text,
      authorEmpId: empId,
      authorName: authorName || empId,
      createdAt: new Date(),
    });
    await task.save();

    const note = task.notes[task.notes.length - 1];
    return Response.json({ message: "Note added.", note }, { status: 201 });
  } catch (error) {
    console.error("Task note error:", error);
    return Response.json({ message: error?.message || "Unable to add note." }, { status: 500 });
  }
}
