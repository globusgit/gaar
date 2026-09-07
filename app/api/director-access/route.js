import { NextResponse } from "next/server";
import connectDB from "@/lib/mongoose";
import { requireAuth } from "@/lib/apiGuard";
import User from "@/models/User";
import Organization from "@/models/Organization";
async function admin(req) {
  const token = await requireAuth(req);
  if (token instanceof Response) return token;
  await connectDB();
  const actor = await User.findById(token.id);
  if (actor?.status !== "Active" || actor.role !== "SYS_ADMIN") return NextResponse.json({ message: "Only system administrators can assign director access" }, { status: 403 });
  return actor;
}
export async function GET(req) {
  const actor = await admin(req);
  if (actor instanceof Response) return actor;
  const user = await User.findById(new URL(req.url).searchParams.get("userId"));
  if (!user) return NextResponse.json({ message: "User not found" }, { status: 404 });
  const companies = await Organization.find({}).select("orgId orgName").sort({ orgName: 1 }).lean();
  return NextResponse.json({ companies, enabled: !!user.directorDashboardAccess, orgIds: user.directorOrgIds || [] });
}
export async function PUT(req) {
  const actor = await admin(req);
  if (actor instanceof Response) return actor;
  const body = await req.json();
  if (typeof body.enabled !== "boolean" || !Array.isArray(body.orgIds) || body.orgIds.some(id => typeof id !== "string")) return NextResponse.json({ message: "Invalid access settings" }, { status: 400 });
  const orgIds = [...new Set(body.orgIds)];
  if (body.enabled && !orgIds.length) return NextResponse.json({ message: "Select at least one company" }, { status: 400 });
  if (await Organization.countDocuments({ orgId: { $in: orgIds } }) !== orgIds.length) return NextResponse.json({ message: "Unknown company selected" }, { status: 400 });
  const target = await User.findById(body.userId);
  if (!target) return NextResponse.json({ message: "User not found" }, { status: 404 });
  if (body.enabled && target.role !== "DIRECTOR") return NextResponse.json({ message: "Save the DIRECTOR role before assigning companies. Other roles cannot receive director access." }, { status: 400 });
  const user = await User.findByIdAndUpdate(body.userId, { directorDashboardAccess: body.enabled, directorOrgIds: body.enabled ? orgIds : [] }, { runValidators: true });
  if (!user) return NextResponse.json({ message: "User not found" }, { status: 404 });
  return NextResponse.json({ message: "Director access saved" });
}
