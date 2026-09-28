import { connectDB } from "@/lib/mongoose";
import TaskVertical from "@/models/TaskVertical";
import { requireAuth, requireOrgScope } from "@/lib/apiGuard";

export async function GET(req) {
  try {
    await connectDB();
    const token = await requireAuth(req);
    if (token instanceof Response) return token;

    const scope = await requireOrgScope(req, null, token.orgId);
    if (scope instanceof Response) return scope;

    const verticals = await TaskVertical.find({ orgId: token.orgId }).sort({ name: 1 }).lean();
    return Response.json({ taskVerticals: verticals.map((v) => v.name) });
  } catch (error) {
    console.error("Task verticals error:", error);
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
    if (!name) return Response.json({ message: "Vertical name is required." }, { status: 400 });

    const vertical = await TaskVertical.create({ name, orgId: token.orgId });
    return Response.json({ taskVerticals: [vertical.name] }, { status: 201 });
  } catch (error) {
    if (error?.code === 11000) {
      return Response.json({ message: "This vertical already exists." }, { status: 409 });
    }
    console.error("Task vertical create error:", error);
    return Response.json({ message: "Something went wrong!" }, { status: 500 });
  }
}
