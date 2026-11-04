import { NextRequest, NextResponse } from "next/server";
import connectDB from "@/lib/mongoose";
import User from "@/models/User";
import { logActivity } from "@/lib/activityLog";
import { requireAuth, requireOrgScope, hasModuleAccess, canAssignRole, canManageRole } from "@/lib/apiGuard";
import Employee from "@/models/Employee";
import { BASIC_USER_MODULES, normalizeUserModules, sanitizeUserModules, filterModulesForDesignation } from "@/lib/userModules";

export async function GET(req, { params }) {
  const token = await requireAuth(req);
  if (token instanceof Response) return token;

  await connectDB();
  const { id } = await params;

  try {
    const user = await User.findById(id).select("-password");

    if (!user) {
      return NextResponse.json(
        { message: "User not found" },
        { status: 404 },
      );
    }

    if (user.orgId !== token.orgId && token.role !== "SYS_ADMIN") {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    const payload = user.toObject();
    payload.modules = sanitizeUserModules(payload.modules);
    // Designation lives on the linked employee record; the edit form needs it
    // to decide whether the Director-only Task Dashboard module can be offered.
    const employee = await Employee.findOne({ orgId: user.orgId, empId: user.username })
      .select("designation")
      .lean();
    payload.designation = employee?.designation || "";

    return NextResponse.json(payload, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { message: "Something went wrong!" },
      { status: 500 },
    );
  }
}

export async function PUT(req, { params }) {
  const token = await requireAuth(req);
  if (token instanceof Response) return token;

  await connectDB();
  const { id } = await params;

  const existing = await User.findById(id);
  if (!existing) {
    return NextResponse.json(
      { message: "User not found" },
      { status: 404 },
    );
  }

  const scope = await requireOrgScope(req, existing.orgId, token.orgId);
  if (scope instanceof Response) return scope;

  try {
    const body = await req.json();

    if (!hasModuleAccess(token, "users")) {
      return NextResponse.json({ message: "Forbidden: Users module required" }, { status: 403 });
    }

    if (!canManageRole(token, existing.role)) {
      return NextResponse.json({ message: "You cannot manage a user above your authority" }, { status: 403 });
    }

    if (body.role === "SYS_ADMIN" && token.role !== "SYS_ADMIN") {
      return NextResponse.json({ message: "Only SYS_ADMIN can assign SYS_ADMIN" }, { status: 403 });
    }

    if (body.role && !canAssignRole(token, body.role)) {
      return NextResponse.json({ message: "You cannot assign a role above your own authority" }, { status: 403 });
    }

    if (body.role && !["SYS_ADMIN", "ADMIN", "ORG_USER", "USER", "MANAGER", "ACCOUNTANT", "ACCOUNTS", "DIRECTOR"].includes(body.role)) {
      return NextResponse.json({ message: "Invalid role" }, { status: 400 });
    }

    if (body.status && !["Active", "Inactive", "Suspended"].includes(body.status)) {
      return NextResponse.json({ message: "Invalid status" }, { status: 400 });
    }

    if ("modules" in body) {
      const modules = normalizeUserModules(body.modules);
      if (!modules) {
        return NextResponse.json({ message: "One or more selected modules are invalid" }, { status: 400 });
      }
      // Task Dashboard is Director-only: keep it only for a Director
      // designation (looked up from the linked employee) or DIRECTOR role.
      const employee = modules.includes("task-dashboard")
        ? await Employee.findOne({ orgId: existing.orgId, empId: existing.username }).select("designation").lean()
        : null;
      body.modules = filterModulesForDesignation(
        modules,
        employee?.designation,
        body.role || existing.role,
      );
    }

    const allowedFields = ["role", "status", "modules"];
    const updateData = {};
    for (const field of allowedFields) {
      if (field in body) {
        updateData[field] = body[field];
      }
    }

    const effectiveRole = updateData.role || existing.role;
    if (effectiveRole === "USER" && !("modules" in body)) {
      updateData.modules = BASIC_USER_MODULES;
    }

    const updated = await User.findOneAndUpdate(
      { _id: id, orgId: token.orgId },
      updateData,
      { returnDocument: "after", runValidators: true },
    );

    if (!updated) {
      return NextResponse.json(
        { message: "User not found" },
        { status: 404 },
      );
    }

    // Keep the linked Employee record in sync, so the Edit Employee page shows
    // the same modules and a later employee save does not undo this change.
    if ("modules" in updateData) {
      await Employee.updateOne(
        { orgId: updated.orgId, empId: updated.username },
        { $set: { modules: updateData.modules } },
      );
    }

    await logActivity({
      activity: "User Updated",
      description: `User ${updated.username} role/modules updated`,
      entity: "User",
      entityId: updated._id.toString(),
      orgId: updated.orgId,
      req: req,
    });

    return NextResponse.json(
      { message: "User updated successfully!", data: updated },
      { status: 200 },
    );
  } catch (err) {
    return NextResponse.json(
      { message: "Something went wrong!" },
      { status: 500 },
    );
  }
}

export async function DELETE(req, { params }) {
  const token = await requireAuth(req);
  if (token instanceof Response) return token;
  if (!hasModuleAccess(token, "users")) {
    return NextResponse.json({ message: "Forbidden: Users module required" }, { status: 403 });
  }
  const { id } = await params;
  if (id === token.id) {
    return NextResponse.json({ message: "You cannot delete your own account" }, { status: 409 });
  }
  await connectDB();
  const target = await User.findOne({ _id: id, orgId: token.orgId });
  if (!target) return NextResponse.json({ message: "User not found" }, { status: 404 });
  if (!canManageRole(token, target.role)) {
    return NextResponse.json({ message: "You cannot delete a user above your authority" }, { status: 403 });
  }
  const deleted = await User.findOneAndDelete({ _id: id, orgId: token.orgId });
  if (!deleted) return NextResponse.json({ message: "User not found" }, { status: 404 });
  return NextResponse.json({ message: "User deleted successfully" });
}