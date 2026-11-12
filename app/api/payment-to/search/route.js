import { NextRequest, NextResponse } from "next/server";
import connectDB from "@/lib/mongoose";
import Employee from "@/models/Employee";
import Client from "@/models/Client";
import { requireAuth, sanitizeRegex } from "@/lib/apiGuard";
import { excludeInactiveEmployees } from "@/lib/activeEmployees";

export async function GET(req) {
  try {
    await connectDB();

    const token = await requireAuth(req);
    if (token instanceof Response) return token;

    const { searchParams } = new URL(req.url);

    const q = searchParams.get("q") || "";
    const type = searchParams.get("type") || ""; // "Employee" | "Client" | "" (both, default)

    const escapedQ = sanitizeRegex(q);
    const regex = new RegExp(escapedQ, "i");

    // Inactive employees are not offered in the Payment To picker.
    const employeeQuery = await excludeInactiveEmployees(
      { orgId: token.orgId, name: regex },
      token.orgId,
    );

    const [employees, clients] = await Promise.all([
      type === "Client"
        ? Promise.resolve([])
        : Employee.find(employeeQuery)
            .sort({ name: 1 })
            .lean(),

      type === "Employee"
        ? Promise.resolve([])
        : Client.find({
            orgId: token.orgId,
            client: regex,
          })
            .sort({ client: 1 })
            .lean(),
    ]);

    const results = [
      ...employees.map((e) => ({
        _id: e._id,
        name: e.name,
        type: "Employee",
        photo: e.photo || null,
      })),

      ...clients.map((c) => ({
        _id: c._id,
        name: c.client,
        type: "Client",
        photo: null,
      })),
    ];

    return NextResponse.json({
      data: results,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: err.message,
      },
      { status: 500 },
    );
  }
}