import { NextRequest, NextResponse } from "next/server";
import connectDB from "@/lib/mongoose";
import Employee from "@/models/Employee";
import User from "@/models/User";
import bcrypt from "bcryptjs";
import path from "path";
import { getPhotoUploadMessage, saveEmployeePhoto } from "@/lib/employeePhoto";
import { logActivity } from "@/lib/activityLog";
import { notifyOrg } from "@/lib/notification";
import { requireAuth, requireOrgScope, sanitizeRegex, sanitizeSortField, hasModuleAccess, canAssignRole } from "@/lib/apiGuard";
import { excludeInactiveEmployees } from "@/lib/activeEmployees";
import { ADMIN_MODULES, ADMINISTRATOR_MODULES, ORG_USER_MODULES, sanitizeUserModules, filterModulesForDesignation } from "@/lib/userModules";
import { buildPersonPhotoMap, attachPersonPhotosToList } from "@/lib/personPhoto";

const ALL_MODULES = [
  "dashboard",
  "employees",
  "clients",
  "work-orders",
  "tenders",
  "reports",
  "fund-request",
  "payments",
  "receivables",
  "organizations",
  "users",
  "ai",
  "settings",
  "master-lists",
  "system-settings",
  "audit-logs",
  "tasks",
];

function getDefaultModules(role) {
  switch (role) {
    case "SYS_ADMIN":
      return ALL_MODULES;
    case "ADMIN":
      return ADMIN_MODULES;
    case "MANAGER":
      return ADMINISTRATOR_MODULES;
    case "ACCOUNTANT":
      return [
        "dashboard",
        "employees",
        "clients",
        "work-orders",
        "fund-request",
        "payments",
        "receivables",
      ];
    case "ORG_USER":
      return ORG_USER_MODULES;
    default:
      return ["dashboard", "fund-request", "payments", "settings"];
  }
}

function getSafeFileName(originalName) {
  const base = path.basename(originalName).replace(/\s+/g, "_");
  const timestamp = Date.now();
  const ext = path.extname(base);
  const name = path.basename(base, ext).replace(/[^a-zA-Z0-9_-]/g, "");
  return `${timestamp}-${name}${ext}`;
}

export async function GET(req) {
  const token = await requireAuth(req);
  if (token instanceof Response) return token;

  try {
    await connectDB();

    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page")) || 1;
    const limit = parseInt(searchParams.get("limit")) || 20;
    const skip = (page - 1) * limit;
    const search = searchParams.get("search") || "";

    const requestedOrgId = searchParams.get("orgId");
    const orgId = token.role === "SYS_ADMIN" && requestedOrgId
      ? requestedOrgId
      : token.orgId;

    const query = { orgId };

    // Only filter to managers when explicitly requested (e.g. by the
    // Reporting Manager picker) — the default listing should still show
    // every employee.
    if (searchParams.get("isManager") === "true") {
      query.isManager = true;
    }

    // The Reporting Manager picker passes ?activeOnly=true so inactive
    // employees are not offered; the default listing still shows everybody.
    if (searchParams.get("activeOnly") === "true") {
      await excludeInactiveEmployees(query, orgId);
    }

    if (search) {
      const escapedSearch = sanitizeRegex(search);
      query.$or = [
        { name: { $regex: escapedSearch, $options: "i" } },
        { empId: { $regex: escapedSearch, $options: "i" } },
        { phone: { $regex: escapedSearch, $options: "i" } },
        { email: { $regex: escapedSearch, $options: "i" } },
        { designation: { $regex: escapedSearch, $options: "i" } },
      ];
    }

    const [employees, total] = await Promise.all([
      Employee.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit),
      Employee.countDocuments(query),
    ]);
    const photoMap = await buildPersonPhotoMap(orgId);
    const data = attachPersonPhotosToList(employees, photoMap, ["managerName"]);

    return NextResponse.json(
      {
        data,
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
      { status: 200 },
    );
  } catch (err) {
    return NextResponse.json(
      { message: "Something went wrong!" },
      { status: 500 },
    );
  }
}

export async function POST(req) {
  const token = await requireAuth(req);
  if (token instanceof Response) return token;

  if (!hasModuleAccess(token, "employees")) {
    return NextResponse.json({ message: "Forbidden: Employees module required" }, { status: 403 });
  }

  try {
    await connectDB();
    const formData = await req.formData();
    const file = formData.get("photo");

    const modulesValue = formData.getAll("modules");
    // Task Dashboard is a Director-only module; drop it for anyone else.
    const modules = filterModulesForDesignation(
      sanitizeUserModules(modulesValue.filter(Boolean)),
      formData.get("designation"),
    );
    const requestedOrgId = formData.get("orgId");
    const orgId = token.role === "SYS_ADMIN" && requestedOrgId
      ? requestedOrgId
      : token.orgId;
    const empId = (formData.get("employeeId") || "").toString().trim();
    const phone = (formData.get("phone") || "").toString().trim();

    const duplicateEmployee = await Employee.findOne({
      orgId,
      $or: [{ empId }, { phone }],
    }).select("empId phone").lean();

    if (duplicateEmployee) {
      const duplicateField = duplicateEmployee.phone === phone
        ? "phone number"
        : "employee ID";
      return NextResponse.json(
        { message: `An employee with this ${duplicateField} already exists in this organization.` },
        { status: 409 },
      );
    }

    let requestedRole = "USER";
    if (formData.get("isManager") === "true") requestedRole = "MANAGER";
    if (
      formData.get("designation") === "Director" ||
      formData.get("designation") === "Administrator"
    ) requestedRole = "ADMIN";
    if (formData.get("designation") === "ACCOUNTANT") requestedRole = "ACCOUNTANT";
    if (!canAssignRole(token, requestedRole)) {
      return NextResponse.json(
        { message: "You cannot create an employee with a role above your own authority" },
        { status: 403 },
      );
    }

    let fileName = "default-avatar.jpg";
    if (file && typeof file !== "string") {
      fileName = getSafeFileName(file.name || "upload.jpg");
      await saveEmployeePhoto(file, fileName, String(orgId));
    }

    const emp = await Employee.create({
      name: formData.get("name"),
      empId,
      phone,
      email: formData.get("email"),
      designation: formData.get("designation"),
      isManager: formData.get("isManager") === "true",
      managerObjId: formData.get("managerId"),
      managerName: formData.get("managerName"),
      orgId: orgId,
      photo: fileName,
      modules,
    });

    if (emp) {
      const defaultPassword = process.env.DEFAULT_EMP_PASSWORD;
      if (!defaultPassword) {
        return NextResponse.json(
          { message: "Server misconfiguration: DEFAULT_EMP_PASSWORD is not set" },
          { status: 500 },
        );
      }
      const hashedPws = await bcrypt.hash(defaultPassword, 10);
      const roleName = requestedRole;
      const userModules = modules.length > 0 ? modules : getDefaultModules(roleName);
      const newUser = new User({
        username: (emp.empId || "").toString().trim(),
        password: hashedPws,
        employeeName: emp.name,
        status: "Active",
        role: roleName,
        isFirstLogin: true,
        empId: emp.empId,
        orgId: emp.orgId,
        modules: userModules,
      });
      const createdUser = await User.create(newUser);

      await notifyOrg(
        emp.orgId,
        "Employee created",
        `${emp.name} (${emp.empId}) was added as ${roleName}.`,
        "info"
      );

      return NextResponse.json({
        message: "Employee created successfully",
        employee: emp,
        user: {
          username: createdUser.username,
          role: createdUser.role,
          modules: createdUser.modules,
          isFirstLogin: createdUser.isFirstLogin,
        },
      }, { status: 201 });
    }

    return NextResponse.json({ message: "Employee created successfully" }, { status: 201 });
  } catch (err) {
    console.error("Employee creation error:", err);
    const photoMessage = getPhotoUploadMessage(err);
    if (photoMessage) {
      return NextResponse.json({ message: photoMessage }, { status: 400 });
    }
    if (err?.code === 11000) {
      const duplicateField = err?.keyPattern?.phone ? "phone number" : "employee ID";
      return NextResponse.json(
        { message: `An employee with this ${duplicateField} already exists in this organization.` },
        { status: 409 },
      );
    }
    return NextResponse.json(
      { message: "Failed to create employee" },
      { status: 500 },
    );
  }
}

export async function PUT(req) {
  const token = await requireAuth(req);
  if (token instanceof Response) return token;

  if (!hasModuleAccess(token, "employees")) {
    return NextResponse.json({ message: "Forbidden: Employees module required" }, { status: 403 });
  }

  await connectDB();

  const formData = await req.formData();
  const id = formData.get("id");
  if (!id) {
    return NextResponse.json({ message: "Employee ID is required" }, { status: 400 });
  }

  const updateData = {
    name: formData.get("name"),
    empId: (formData.get("employeeId") || "").toString().trim(),
    phone: formData.get("phone"),
    email: formData.get("email"),
    designation: formData.get("designation"),
    isManager: formData.get("isManager") === "true",
    managerName: formData.get("managerName"),
    managerObjId: formData.get("managerId"),
  };

  const requestedOrgId = formData.get("orgId");
  if (requestedOrgId && token.role === "SYS_ADMIN") {
    updateData.orgId = requestedOrgId;
  }

  const file = formData.get("photo");

  if (file && typeof file !== "string" && file.size > 0) {
    const safeName = getSafeFileName(file.name);
    await saveEmployeePhoto(file, safeName, String(token.orgId));

    updateData.photo = safeName;
  }

  const existing = await Employee.findOne({ _id: id, orgId: token.orgId });
  if (!existing) {
    return NextResponse.json(
      { message: "Employee not found" },
      { status: 404 },
    );
  }

  const scope = await requireOrgScope(req, existing.orgId, token.orgId);
  if (scope instanceof Response) return scope;

  const updated = await Employee.findOneAndUpdate({ _id: id, orgId: token.orgId }, updateData, {
    returnDocument: "after",
  });

  if (!updated) {
    return NextResponse.json(
      { message: "Employee not found" },
      { status: 404 },
    );
  }

  const orgId = updateData.orgId || existing.orgId;

  await logActivity({
    activity: "Employee Updated",
    description: `Employee ${updated.name} (${updated.empId}) was updated`,
    entity: "Employee",
    entityId: updated._id.toString(),
    orgId: orgId,
    req: req,
  });

  return NextResponse.json(updated);
}