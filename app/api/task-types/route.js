import { connectDB } from "@/lib/mongoose";
import TaskType from "@/models/TaskType";
import SubTaskType from "@/models/SubTaskType";
import { requireAuth, requireOrgScope } from "@/lib/apiGuard";

export async function GET(req) {
  try {
    await connectDB();
    const token = await requireAuth(req);
    if (token instanceof Response) return token;

    const scope = await requireOrgScope(req, null, token.orgId);
    if (scope instanceof Response) return scope;

    const { searchParams } = new URL(req.url);
    const taskSource = searchParams.get("taskSource")?.trim() || "";
    const taskVertical = searchParams.get("taskVertical")?.trim() || "";

    const query = { orgId: token.orgId };
    if (taskSource) query.taskSource = taskSource;
    if (taskSource === "Project" && taskVertical) query.taskVertical = taskVertical;

    const [types, subTypes] = await Promise.all([
      TaskType.find(query).sort({ name: 1 }).lean(),
      SubTaskType.find(query).sort({ name: 1 }).lean(),
    ]);

    // The task pages expect [{ name, subTypes: [...] }] so that sub-task
    // options can be resolved once a task type is chosen.
    const subTypesByType = new Map();
    for (const sub of subTypes) {
      const list = subTypesByType.get(sub.taskType) || [];
      if (!list.includes(sub.name)) list.push(sub.name);
      subTypesByType.set(sub.taskType, list);
    }

    return Response.json({
      taskTypes: types.map((t) => ({
        name: t.name,
        subTypes: subTypesByType.get(t.name) || [],
      })),
    });
  } catch (error) {
    console.error("Task types error:", error);
    return Response.json({ message: "Something went wrong!" }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    await connectDB();
    const token = await requireAuth(req);
    if (token instanceof Response) return token;

    const scope = await requireOrgScope(req, null, token.orgId);
    if (scope instanceof Response) return scope;

    const body = await req.json();
    const name = String(body.name || "").trim();
    const taskSource = String(body.taskSource || "").trim();
    const taskVertical = body.taskVertical ? String(body.taskVertical).trim() : undefined;

    if (!name || !taskSource) {
      return Response.json({ message: "Name and task source are required." }, { status: 400 });
    }

    const taskType = await TaskType.create({ name, taskSource, taskVertical, orgId: token.orgId });
    return Response.json({ taskTypes: [taskType.name] }, { status: 201 });
  } catch (error) {
    if (error?.code === 11000) {
      return Response.json({ message: "This task type already exists for the selected scope." }, { status: 409 });
    }
    console.error("Task type create error:", error);
    return Response.json({ message: "Something went wrong!" }, { status: 500 });
  }
}