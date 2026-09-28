import { connectDB } from "@/lib/mongoose";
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
    const taskType = searchParams.get("taskType")?.trim() || "";

    const query = { orgId: token.orgId };
    if (taskSource) query.taskSource = taskSource;
    if (taskSource === "Project" && taskVertical) query.taskVertical = taskVertical;
    if (taskType) query.taskType = taskType;

    const subTypes = await SubTaskType.find(query).sort({ name: 1 }).lean();
    return Response.json({ subTaskTypes: subTypes.map((s) => s.name) });
  } catch (error) {
    console.error("Sub-task types error:", error);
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
    const taskType = String(body.taskType || "").trim();
    const taskSource = String(body.taskSource || "").trim();
    const taskVertical = body.taskVertical ? String(body.taskVertical).trim() : undefined;

    if (!name || !taskType || !taskSource) {
      return Response.json({ message: "Name, task type, and task source are required." }, { status: 400 });
    }

    const subTaskType = await SubTaskType.create({ name, taskType, taskSource, taskVertical, orgId: token.orgId });
    return Response.json({ subTaskTypes: [subTaskType.name] }, { status: 201 });
  } catch (error) {
    if (error?.code === 11000) {
      return Response.json({ message: "This sub-task type already exists for the selected scope." }, { status: 409 });
    }
    console.error("Sub-task type create error:", error);
    return Response.json({ message: "Something went wrong!" }, { status: 500 });
  }
}
