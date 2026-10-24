import connectDB from "@/lib/mongoose";
import TenderInfo from "@/models/TenderInfo";
import WorkOrder from "@/models/WorkOrder";
import PaymentInfo from "@/models/PaymentInfo";
import ReceivableInfo from "@/models/ReceivableInfo";
import FundRequest from "@/models/FundRequest";
import Task from "@/models/Task";
import Organization from "@/models/Organization";
import { emailDirectorsReport } from "@/lib/email";

function periodRange(period) {
  const now = new Date();
  if (period === "weekly") {
    const s = new Date(now); s.setDate(now.getDate() - 6); s.setHours(0,0,0,0);
    return { start: s, end: new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23,59,59,999) };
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

export async function sendPeriodReport(orgId, period) {
  await connectDB();
  const range = periodRange(period);
  if (!range) throw new Error("invalid period");
  const between = (field) => ({ [field]: { $gte: range.start, $lte: range.end } });

  const tenderAgg = await TenderInfo.aggregate([{ $match: { orgId, ...between("tenderDate") } }, { $group: { _id: { v: "$vertical", sv: "$subVertical" }, count: { $sum: 1 }, value: { $sum: { $ifNull: ["$tenderValue", 0] } } } }]);
  const woAgg = await WorkOrder.aggregate([{ $match: { orgId, ...between("woDate") } }, { $group: { _id: { v: "$vertical", sv: "$subVertical" }, count: { $sum: 1 }, value: { $sum: { $ifNull: ["$woValue", 0] } } } }]);
  const payAgg = await PaymentInfo.aggregate([{ $match: { orgId, createdAt: { $gte: range.start, $lte: range.end } } }, { $group: { _id: { v: "$vertical", sv: "$subVertical" }, count: { $sum: 1 }, requested: { $sum: { $ifNull: ["$requestAmount", 0] } }, paid: { $sum: { $ifNull: ["$paidAmount", 0] } } } }]);
  const recAgg = await ReceivableInfo.aggregate([{ $match: { orgId, createdAt: { $gte: range.start, $lte: range.end } } }, { $group: { _id: { v: "$vertical", sv: "$subVertical" }, count: { $sum: 1 }, amount: { $sum: { $ifNull: ["$receivableAmount", 0] } } } }]);
  const frAgg = await FundRequest.aggregate([{ $match: { orgId, createdAt: { $gte: range.start, $lte: range.end } } }, { $group: { _id: { v: "$vertical", sv: "$subVertical" }, count: { $sum: 1 }, amount: { $sum: { $ifNull: ["$amount", 0] } } } }]);
  const taskAgg = await Task.aggregate([{ $match: { orgId, createdAt: { $gte: range.start, $lte: range.end } } }, { $group: { _id: { v: "$taskVertical", sv: "$subVertical" }, count: { $sum: 1 } } }]);

  const mods = [
    { name: "Tenders", rows: tenderAgg, valKey: "value" },
    { name: "Work Orders", rows: woAgg, valKey: "value" },
    { name: "Payments", rows: payAgg, valKey: "paid" },
    { name: "Receivables", rows: recAgg, valKey: "amount" },
    { name: "Fund Requests", rows: frAgg, valKey: "amount" },
    { name: "Tasks", rows: taskAgg, valKey: null },
  ];
  let html = `<h2>${period} report (${range.start.toDateString()} - ${range.end.toDateString()})</h2>`;
  for (const m of mods) {
    html += `<h3>${m.name}</h3><table border="1" cellpadding="4"><tr><th>Vertical</th><th>Sub-Vertical</th><th>Count</th><th>Value</th></tr>`;
    for (const r of m.rows) {
      const v = r._id?.v || "-";
      const sv = r._id?.sv || "-";
      const val = m.valKey ? (r[m.valKey] || 0) : "-";
      html += `<tr><td>${v}</td><td>${sv}</td><td>${r.count}</td><td>${val}</td></tr>`;
    }
    html += `</table>`;
  }
  return emailDirectorsReport(orgId, `[GAAR] ${period} report`, html);
}