import { NextResponse } from "next/server";
import connectDB from "@/lib/mongoose";
import TenderInfo from "@/models/TenderInfo";
import WorkOrder from "@/models/WorkOrder";
import PaymentInfo from "@/models/PaymentInfo";
import ReceivableInfo from "@/models/ReceivableInfo";
import FundRequest from "@/models/FundRequest";
import Task from "@/models/Task";
import Employee from "@/models/Employee";
import Client from "@/models/Client";
import Vendor from "@/models/Vendor";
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

// Person / party names: full list, unique ignoring letter case and extra spaces, sorted A-Z
const uniqueNames = (values) => {
  const byKey = new Map();
  for (const value of cleanStrings(values)) {
    const name = value.replace(/\s+/g, " ");
    const key = name.toLowerCase();
    if (!byKey.has(key)) byKey.set(key, name);
  }
  return uniqueSorted(Array.from(byKey.values()));
};

/**
 * GET /api/reports/references?module=<tenders|work-orders|payments|receivables|fund-requests|tasks|employees>
 * Returns { label, options: [{ value, label }] } - the list of reference numbers
 * (Tender No, WO No, Request No, FR No, Task ID, Emp ID ...) for the module, used by
 * the searchable dropdown on the Reports page.
 * For fund-requests it also returns requestedByOptions (all employees) and
 * paymentToOptions (all employees, clients and vendors), read live from the database.
 * Names already stored on fund requests are included as well.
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
    // Extra dropdown lists that only some modules provide
    let extra = {};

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
      const [frNos, requestedByNames, paymentToNames, employeeNames, clientNames, vendorNames] = await Promise.all([
        FundRequest.distinct("frNo", { orgId }),
        FundRequest.distinct("requestedBy", { orgId }),
        FundRequest.distinct("paymentTo", { orgId }),
        Employee.distinct("name", { orgId }),
        Client.distinct("client", { orgId }),
        Vendor.distinct("name", { orgId }),
      ]);
      options = toOptions(frNos);
      extra = {
        requestedByOptions: uniqueNames([...employeeNames, ...requestedByNames]),
        paymentToOptions: uniqueNames([...employeeNames, ...clientNames, ...vendorNames, ...paymentToNames]),
      };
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

    return NextResponse.json({ module: moduleName, label, options, ...extra });
  } catch (err) {
    console.error("Reports references error:", err);
    return NextResponse.json({ message: "Something went wrong!" }, { status: 500 });
  }
}