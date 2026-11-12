import { NextRequest, NextResponse } from "next/server"
import connectDB from "@/lib/mongoose"
import Employee from "@/models/Employee"
import User from "@/models/User"
import { requireAuth, requireOrgScope, sanitizeRegex, sanitizeSortField, canAccessOrg } from "@/lib/apiGuard"
import { excludeInactiveUsers } from "@/lib/activeEmployees"

export async function GET(req) {
  const token = await requireAuth(req);
  if (token instanceof Response) return token;

  await connectDB()

  const { searchParams } = new URL(req.url)
  const search = sanitizeRegex(searchParams.get("search") || "")
  const requestedOrgId = searchParams.get("orgId")
  // Honor an explicit ?orgId= only when the caller is allowed to see it
  // (their own org, or SYS_ADMIN). This matters when a SYS_ADMIN/ADMIN is
  // creating an employee under a different organization than their own —
  // otherwise the manager search would always scope to the caller's org
  // and return "no user found" for every other org.
  const orgId = requestedOrgId && canAccessOrg(token, requestedOrgId)
    ? requestedOrgId
    : token.orgId
  const page = parseInt(searchParams.get("page")) || 1
  const limit = parseInt(searchParams.get("limit")) || 10
  const skip = (page - 1) * limit

  const query = {
    ...(orgId ? { orgId } : {}),
    ...(search
      ? {
          $or: [
            { employeeName: { $regex: search, $options: "i" } },
            { username: { $regex: search, $options: "i" } },
            { role: { $regex: search, $options: "i" } },
            { status: { $regex: search, $options: "i" } },
          ],
        }
      : {}),
  }

  // Pickers pass ?activeOnly=true so inactive users are not offered.
  // The Users list page does not, so it still shows everybody.
  if (searchParams.get("activeOnly") === "true") {
    await excludeInactiveUsers(query, orgId)
  }

  const [users, total] = await Promise.all([
    User.find(query).select("-password").skip(skip).limit(limit),
    User.countDocuments(query),
  ])

  return NextResponse.json({ data: users, total })
}