import { NextResponse } from "next/server";
import connectDB from "@/lib/mongoose";
import { requireAuth } from "@/lib/apiGuard";
import User from "@/models/User";
import Organization from "@/models/Organization";
import ReceivableInfo from "@/models/ReceivableInfo";
export async function GET(req) {
  const token = await requireAuth(req);
  if (token instanceof Response) return token;
  await connectDB();
  // Read current permissions from the database so revocation does not wait for JWT expiry.
  const user = await User.findById(token.id);
  if (user?.status !== "Active" || user.role !== "DIRECTOR" || !user.directorDashboardAccess || !user.directorOrgIds?.length) return NextResponse.json({ message: "Director dashboard access has not been assigned to your account." }, { status: 403 });
  const companies = await Organization.find({ orgId: { $in: user.directorOrgIds } }).select("orgId orgName").sort({ orgName: 1 }).lean();
  const requested = new URL(req.url).searchParams.get("orgId");
  if (requested && !companies.some(company => company.orgId === requested)) return NextResponse.json({ message: "Company access denied" }, { status: 403 });
  const ids = requested ? [requested] : companies.map(company => company.orgId);
  const now = new Date();
  const rows = await ReceivableInfo.aggregate([
    { $match: { orgId: { $in: ids } } },
    { $group: { _id: "$orgId", receivable: { $sum: "$receivableAmount" }, received: { $sum: "$receivedAmount" }, outstanding: { $sum: "$balanceReceivableAmount" }, overdue: { $sum: { $cond: [{ $and: [{ $ne: [{ $ifNull: ["$dueDate", null] }, null] }, { $lt: ["$dueDate", now] }, { $gt: ["$balanceReceivableAmount", 0] }] }, "$balanceReceivableAmount", 0] } } } }
  ]);
  const summary = companies.filter(company => ids.includes(company.orgId)).map(company => ({ orgId: company.orgId, name: company.orgName, receivable: 0, received: 0, outstanding: 0, overdue: 0, ...rows.find(row => row._id === company.orgId) }));
  const overdue = await ReceivableInfo.find({ orgId: { $in: ids }, dueDate: { $lt: now }, balanceReceivableAmount: { $gt: 0 } }).select("orgId paymentFrom invoiceNo dueDate balanceReceivableAmount").sort({ dueDate: 1 }).limit(20).lean();
  return NextResponse.json({ companies, summary, overdue, updatedAt: now }, { headers: { "Cache-Control": "no-store" } });
}
