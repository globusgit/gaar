import connectDB from "@/lib/mongoose";
import WorkOrder from "@/models/WorkOrder";
import { requireAuth, sanitizeRegex } from "@/lib/apiGuard";
import * as XLSX from "xlsx";

export async function GET(req) {
  const token = await requireAuth(req);
  if (token instanceof Response) return token;

  try {
    await connectDB();
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") || "";
    const query = { orgId: token.orgId };

    if (search) {
      const escapedSearch = sanitizeRegex(search);
      query.$or = [
        { woNo: { $regex: escapedSearch, $options: "i" } },
        { woTitle: { $regex: escapedSearch, $options: "i" } },
        { tenderDesc: { $regex: escapedSearch, $options: "i" } },
        { client: { $regex: escapedSearch, $options: "i" } },
        { tenderNo: { $regex: escapedSearch, $options: "i" } },
        { status: { $regex: escapedSearch, $options: "i" } },
      ];
    }

    const workOrders = await WorkOrder.find(query).sort({ createdAt: -1 }).lean();
    const data = workOrders.map((wo) => ({
      "WO No": wo.woNo || "",
      Title: wo.woTitle || "",
      Description: wo.tenderDesc || "",
      Client: wo.client || "",
      "Tender No": wo.tenderNo || "",
      Status: wo.status || "",
      "Start Date": wo.woDate
        ? new Date(wo.woDate).toLocaleDateString("en-IN")
        : "",
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Work Orders");
    const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });

    return new Response(buffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": 'attachment; filename="WorkOrders.xlsx"',
      },
    });
  } catch (err) {
    console.error("Work order export error:", err);
    return Response.json({ message: "Unable to export work orders" }, { status: 500 });
  }
}
