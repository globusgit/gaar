import { NextResponse } from "next/server";
import connectDB from "@/lib/mongoose";
import Vendor from "@/models/Vendor";
import { requireAuth, sanitizeRegex } from "@/lib/apiGuard";

// GET /api/vendor?q=<search>  -> saved vendors (with bank details) for the user's org
export async function GET(req) {
  try {
    await connectDB();

    const token = await requireAuth(req);
    if (token instanceof Response) return token;

    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim();

    const filter = { orgId: token.orgId };
    if (q) filter.name = new RegExp(sanitizeRegex(q), "i");

    const vendors = await Vendor.find(filter).sort({ name: 1 }).limit(50).lean();

    return NextResponse.json({
      data: vendors.map((v) => ({
        _id: v._id,
        name: v.name,
        bankName: v.bankName || "",
        accountNo: v.accountNo || "",
        branchName: v.branchName || "",
        ifsc: v.ifsc || "",
      })),
    });
  } catch (err) {
    return NextResponse.json({ message: "Unable to fetch vendors" }, { status: 500 });
  }
}