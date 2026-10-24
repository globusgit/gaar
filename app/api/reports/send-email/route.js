import { NextResponse } from "next/server";
import connectDB from "@/lib/mongoose";
import TenderInfo from "@/models/TenderInfo";
import WorkOrder from "@/models/WorkOrder";
import PaymentInfo from "@/models/PaymentInfo";
import ReceivableInfo from "@/models/ReceivableInfo";
import FundRequest from "@/models/FundRequest";
import Task from "@/models/Task";
import { requireAuth } from "@/lib/apiGuard";
import { emailDirectorsReport } from "@/lib/email";

function periodRange(period) {
  const now = new Date();
  if (period === "weekly") {
    const s = new Date(now); s.setDate(now.getDate() - 6); s.setHours(0,0,0,0);
    return { start: s, end: new Date(now.setHours(23,59,59,999)) };
  }
  if (period === "monthly") {
    return { start: new Date(now.getFullYear(), now.getMonth(), 1), end: new Date(now.getFullYear(), now.getMonth()+1, 0, 23,59,59,999) };
  }
  if (period === "quarterly") {
    const q = Math.floor(now.getMonth()/3);
    return { start: new Date(now.getFullYear(), q*3, 1), end: new Date(now.getFullYear(), q*3+3, 0, 23,59,59,999) };
  }
  return null;
}

export async function POST(req) {
  const token = await requireAuth(req);
  if (token instanceof Response) return token;
  try {
    await connectDB();
    const orgId = token.orgId;
    const { period = "weekly" } = await req.json().catch(() => ({}));
    const range = periodRange(period);
    if (!range) return NextResponse.json({ message: "invalid period" }, { status: 400 });

    const dateFilter = (field) => ({ [field]: { $gte: range.start, $lte: range.end } });

    const modules = [];
    // Tenders
    const tenderAgg = await TenderInfo.aggregate([
      { $match: { orgId, ...dateFilter("tenderDate") } },
      { $group: { _id: { v: "$vertical", sv: "$subVertical" }, count: { $sum: 1 }, value: { $sum: { $ifNull: ["$tenderValue", 0] } } } },
    ]);
    modules.push({ name: "Tenders", rows: tenderAgg });
    // Work Orders
    const woAgg = await WorkOrder.aggregate([
      { $match: { orgId, ...dateFilter("woDate") } },
      { $group: { _id: { v: "$vertical", sv: "$subVertical" }, count: { $sum: 1 }, value: { $sum: { $ifNull: ["$woValue", 0] } } } },
    ]);
    modules.push({ name: "Work Orders", rows: woAgg });
    // Payments
    const payAgg = await PaymentInfo.aggregate([
      { $match: { orgId, createdAt: { $gte: range.start, $lte: range.end } } },
      { $group: { _id: { v: "$vertical", sv: "$subVertical" }, count: { $sum: 1 }, requested: { $sum: { $ifNull: ["$requestAmount", 0] } }, paid: { $sum: { $ifNull: ["$paidAmount", 0] } } } },
    ]);
    modules.push({ name: "Payments", rows: payAgg });
    // Receivables
    const recAgg = await ReceivableInfo.aggregate([
      { $match: { orgId, createdAt: { $gte: range.start, $lte: range.end } } },
      { $group: { _id: { v: "$vertical", sv: "$subVertical" }, count: { $sum: 1 }, amount: { $sum: { $ifNull: ["$receivableAmount", 0] } } } },
    ]);
    modules.push({ name: "Receivables", rows: recAgg });
    // Fund Requests
    const frAgg = await FundRequest.aggregate([
      { $match: { orgId, createdAt: { $gte: range.start, $lte: range.end } } },
      { $group: { _id: { v: "$vertical", sv: "$subVertical" }, count: { $sum: 1 }, amount: { $sum: { $ifNull: ["$amount", 0] } } } },
    ]);
    modules.push({ name: "Fund Requests", rows: frAgg });
    // Tasks
    const taskAgg = await Task.aggregate([
      { $match: { orgId, createdAt: { $gte: range.start, $lte: range.end } } },
      { $group: { _id: { v: "$taskVertical", sv: "$subVertical" }, count: { $sum: 1 } } },
    ]);
    modules.push({ name: "Tasks", rows: taskAgg });

    let html = `<h2>${period} report (${range.start.toDateString()} - ${range.end.toDateString()})</h2>`;
    for (const m of modules) {
      html += `<h3>${m.name}</h3><table border="1" cellpadding="4"><tr><th>Vertical</th><th>Sub-Vertical</th><th>Count</th><th>Value</th></tr>`;
      for (const r of m.rows) {
        const v = r._id?.v || "-";
        const sv = r._id?.sv || "-";
        const val = r.value ?? r.requested ?? r.amount ?? 0;
        html += `<tr><td>${v}</td><td>${sv}</td><td>${r.count}</td><td>${val}</td></tr>`;
      }
      html += `</table>`;
    }

    const appUrl = process.env.NEXT_PUBLIC_API_BASE_URL || new URL(req.url).origin;
    const res = await emailDirectorsReport(orgId, `[GAAR] ${period} report`, html);
    return NextResponse.json({ ok: true, email: res, period });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ message: "failed" }, { status: 500 });
  }
}