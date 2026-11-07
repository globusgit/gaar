import { NextResponse } from "next/server";
import connectDB from "@/lib/mongoose";
import TenderInfo from "@/models/TenderInfo";
import WorkOrder from "@/models/WorkOrder";
import PaymentInfo from "@/models/PaymentInfo";
import ReceivableInfo from "@/models/ReceivableInfo";
import FundRequest from "@/models/FundRequest";
import Task from "@/models/Task";
import Employee from "@/models/Employee";
import { requireAuth } from "@/lib/apiGuard";

// Upper limit so the dropdown never ships an unbounded list
const MAX_OPTIONS = 5000;

const cleanStrings = (arr) =>
  (arr || [])
    .filter((v) => typeof v === "string" && v.trim() !== "")
    .map((v) => v.trim());

// Unique + naturally sorted (so "WO-2" comes before "WO-10")
const uniqueSorted = (arr) =>
  Array.from(new Set(arr)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }));

const toOptions = (values) => uniqueSorted(cleanStrings(values)).slice(0, MAX_OPTIONS).map((v) => ({ value: v, label: v }));

/**
 * GET /api/reports/references?module=<tenders|work-orders|payments|receivables|fund-requests|tasks|employees>
 * Returns { label, options: [{ value, label }] } - the list of reference numbers
 * (Tender No, WO No, Request No, FR No, Task ID, Emp ID ...) for the module, used by
 * the searchable dropdown on the Reports page.
 */
export async function GET(req) {
  const token = await requireAuth(req);
  if (token instanceof Response) return token;

  try {
    await connectDB();
    const { searchParams } = new URL(req.url);
    const moduleName = searchParams.get("module") || "";
    const orgId = token.orgId;

    let label = "";
    let options = [];

    if (moduleName === "tenders") {
      label = "Tender No";
      options = toOptions(await TenderInfo.distinct("tenderNo", { orgId }));
    } else if (moduleName === "work-orders") {
      label = "WO No";
      options = toOptions(await WorkOrder.distinct("woNo", { orgId }));
    } else if (moduleName === "payments") {
      label = "Request No";
      options = toOptions(await PaymentInfo.distinct("requestNo", { orgId }));
    } else if (moduleName === "receivables") {
      // Receivables have no number of their own, so they are picked by the
      // WO No / Tender No they belong to.
      label = "WO / Tender No";
      const [woNos, tenderNos] = await Promise.all([
        ReceivableInfo.distinct("woNo", { orgId }),
        ReceivableInfo.distinct("tenderNo", { orgId }),
      ]);
      options = toOptions([...woNos, ...tenderNos]);
    } else if (moduleName === "fund-requests") {
      label = "FR No";
      options = toOptions(await FundRequest.distinct("frNo", { orgId }));
    } else if (moduleName === "tasks") {
      label = "Task ID";
      options = toOptions(await Task.distinct("taskId", { orgId }));
    } else if (moduleName === "employees") {
      label = "Employee";
      const emps = await Employee.find({ orgId, empId: { $exists: true, $nin: [null, ""] } }, { empId: 1, name: 1 })
        .sort({ empId: 1 })
        .limit(MAX_OPTIONS)
        .lean();
      const seen = new Set();
      options = [];
      for (const e of emps) {
        const id = String(e.empId).trim();
        if (!id || seen.has(id)) continue;
        seen.add(id);
        options.push({ value: id, label: e.name ? `${id} — ${e.name}` : id });
      }
    } else {
      return NextResponse.json({ message: "Unsupported module" }, { status: 400 });
    }

    return NextResponse.json({ module: moduleName, label, options });
  } catch (err) {
    console.error("Reports references error:", err);
    return NextResponse.json({ message: "Something went wrong!" }, { status: 500 });
  }
}