import { NextRequest, NextResponse } from "next/server";
import connectDB from "@/lib/mongoose";
import Employee from "@/models/Employee";
import { requireAuth, requireOrgScope, sanitizeRegex, sanitizeSortField, canAccessOrg } from "@/lib/apiGuard";
import { excludeInactiveEmployees } from "@/lib/activeEmployees";

export async function GET(req) {
  const token = await requireAuth(req);
  if (token instanceof Response) return token;

  try {
    await connectDB();
    const { searchParams } = new URL(req.url);

    const page = Number(searchParams.get("page") || 1)
    const limit = Number(searchParams.get("limit") || 10)
    const search = sanitizeRegex(searchParams.get("search") || "")
    const requestedOrgId = searchParams.get("orgId")
    const orgId = requestedOrgId && canAccessOrg(token, requestedOrgId)
      ? requestedOrgId
      : token.orgId

    const query = { ...(orgId ? { orgId } : {}) }

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: "i" } },
        { empId: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
        { phone: { $regex: search, $options: "i" } },
        { designation: { $regex: search, $options: "i" } }
      ]
    }

    // Pickers pass ?activeOnly=true so inactive employees are not offered.
    // The Employees list page does not, so it still shows everybody.
    if (searchParams.get("activeOnly") === "true") {
      await excludeInactiveEmployees(query, orgId);
    }

    const skip = (page - 1) * limit;

    const [total, employees] = await Promise.all([
      Employee.countDocuments(query),
      Employee.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit),
    ]);

    return NextResponse.json({
      data: employees,
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit)
    }, { status: 200 });
  } catch (err) {
    return NextResponse.json({ message: "Something went wrong!" }, { status: 500 });
  }
}