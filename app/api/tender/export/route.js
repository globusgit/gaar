import { NextResponse } from "next/server";
import connectDB from "@/lib/mongoose";
import TenderInfo from "@/models/TenderInfo";
import { requireAuth } from "@/lib/apiGuard";
import * as XLSX from "xlsx";

export async function GET(req) {
  await connectDB();

  const token = await requireAuth(req);
  if (token instanceof Response) return token;

  try {
    const orgId = token.orgId;

    const tenders = await TenderInfo.find({ orgId }).sort({ createdAt: -1 }).lean();
    const data = tenders.map((t) => ({
      "Tender No": t.tenderNo || "",
      Description: t.description || "",
      Department: t.tenderingDepartment || "",
      Client: t.client || "",
      "Tender Value": t.tenderValue || 0,
      Status: t.status || "",
      Position: t.position || "",
      EMD: t.emdAmount || 0,
      BG: t.bgAmount || 0,
      "Tender Date": t.tenderDate ? new Date(t.tenderDate).toLocaleDateString("en-IN") : "",
    }));
    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Tenders");
    const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": 'attachment; filename="tenders.xlsx"',
      },
    });
  } catch (err) {
    return NextResponse.json(
      { message: "Something went wrong!" },
      { status: 500 },
    );
  }
}
