import { NextResponse } from "next/server";
import connectDB from "@/lib/mongoose";
import Employee from "@/models/Employee";
import User from "@/models/User";
import { logActivity } from "@/lib/activityLog";
import { requireAuth, hasModuleAccess } from "@/lib/apiGuard";
import path from "path";
import { saveEmployeePhoto, getPhotoUploadMessage } from "@/lib/employeePhoto";
import { sanitizeUserModules, filterModulesForDesignation } from "@/lib/userModules";

export async function GET(req, { params }) {
  const token = await requireAuth(req);
  if (token instanceof Response) return token;

  await connectDB();
  const { id } = await params;

  try {
    const employee = await Employee.findOne({ _id: id, orgId: token.orgId });
    if (!employee) {
      return NextResponse.json(
        { message: "Employee not found" },
        { status: 404 },
      );
    }

    const payload = employee.toObject();
    payload.modules = sanitizeUserModules(payload.modules);

    return NextResponse.json(payload, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { message: "Something went wrong!" },
      { status: 500 },
    );
  }
}

function getSafeFileName(originalName) {
  const base = path.basename(originalName).replace(/\s+/g, "_");
  const timestamp = Date.now();
  const ext = path.extname(base);
  const name = path.basename(base, ext).replace(/[^a-zA-Z0-9_-]/g, "");
  return `${timestamp}-${name}${ext}`;
}

export async function PUT(req, { params }) {
  const token = await requireAuth(req);
  if (token instanceof Response) return token;
  if (!hasModuleAccess(token, "employees")) {
    return NextResponse.json({ message: "Forbidden: Employees module required" }, { status: 403 });
  }

  await connectDB();

  const { id } = await params;
  const formData = await req.formData();

  try {
    const existing = await Employee.findOne({ _id: id, orgId: token.orgId });
    if (!existing) {
      return NextResponse.json(
        { message: "Employee not found" },
        { status: 404 },
      );
    }

    const updateData = {
      name: formData.get("name"),
      empId: (formData.get("employeeId") || "").toString().trim(),
      phone: formData.get("phone"),
      email: formData.get("email"),
      designation: formData.get("designation"),
      isManager: formData.get("isManager") === "true",
      managerName: formData.get("managerName"),
      orgId: existing.orgId,
    };

    const modulesValue = formData.getAll("modules");
    // Task Dashboard is a Director-only module; drop it for anyone else.
    const modules = filterModulesForDesignation(
      sanitizeUserModules(modulesValue.filter(Boolean)),
      formData.get("designation"),
    );
    const modulesSubmitted = formData.has("modules");
    if (modulesSubmitted) {
      updateData.modules = modules;
    }

    const file = formData.get("photo");

    if (file && typeof file !== "string" && file.size > 0) {
      const safeName = getSafeFileName(file.name);
      await saveEmployeePhoto(file, safeName, String(token.orgId));

      updateData.photo = safeName;
    }

    const updated = await Employee.findOneAndUpdate({ _id: id, orgId: token.orgId }, updateData, {
      returnDocument: "after",
    });

    if (updated) {
      const userUpdate = {
        $set: {
          employeeName: updated.name,
          empId: updated.empId,
          username: updated.empId,
        },
      };

      if (modulesSubmitted) {
        userUpdate.$set.modules = modules;
      }

      await User.updateOne(
        {
          orgId: token.orgId,
          $or: [{ username: existing.empId }, { empId: existing.empId }],
        },
        userUpdate,
      );
    }

    // Make sure the module change always reaches the linked login account,
    // even when its username is the old Employee ID or the phone number.
    if (updated && modulesSubmitted) {
      const linkKeys = [...new Set([existing.empId, updated.empId, existing.phone, updated.phone].filter(Boolean))];
      await User.updateMany(
        { orgId: token.orgId, $or: [{ username: { $in: linkKeys } }, { empId: { $in: linkKeys } }] },
        { $set: { modules } },
      );
    }

    if (updated) {
      await logActivity({
        activity: "Employee Updated",
        description: `Employee ${updated.name} was updated`,
        entity: "Employee",
        entityId: updated._id.toString(),
        orgId: updated.orgId,
        req: req,
      });
    }

    return NextResponse.json(updated);
  } catch (err) {
    console.error("Employee update error:", err);
    const photoMessage = getPhotoUploadMessage(err);
    if (photoMessage) {
      return NextResponse.json({ message: photoMessage }, { status: 400 });
    }
    return NextResponse.json(
      { message: "Something went wrong while updating the employee." },
      { status: 500 },
    );
  }
}

export async function DELETE(req, { params }) {
  const token = await requireAuth(req);
  if (token instanceof Response) return token;
  if (!hasModuleAccess(token, "employees")) {
    return NextResponse.json({ message: "Forbidden: Employees module required" }, { status: 403 });
  }
  await connectDB();
  const { id } = await params;
  const employee = await Employee.findOne({ _id: id, orgId: token.orgId });
  if (!employee) return NextResponse.json({ message: "Employee not found" }, { status: 404 });
  if (employee.empId === token.username || employee.phone === token.username) {
    return NextResponse.json({ message: "You cannot delete your own employee record" }, { status: 409 });
  }
  await Promise.all([
    Employee.deleteOne({ _id: id, orgId: token.orgId }),
    User.deleteOne({ username: employee.empId, orgId: token.orgId }),
  ]);
  return NextResponse.json({ message: "Employee deleted successfully" });
}