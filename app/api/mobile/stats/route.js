import { NextResponse } from "next/server";
import connectDB from "@/lib/mongoose";
import { requireAuth, hasModuleAccess } from "@/lib/apiGuard";
import TenderInfo from "@/models/TenderInfo";
import WorkOrder from "@/models/WorkOrder";
import PaymentInfo from "@/models/PaymentInfo";
import ReceivableInfo from "@/models/ReceivableInfo";
import FundRequest from "@/models/FundRequest";
import Employee from "@/models/Employee";
import Client from "@/models/Client";

/**
 * GET /api/mobile/stats
 * Returns dashboard statistics counts for the mobile app.
 * Requires mobile Bearer token or NextAuth session.
 */
export async function GET(req) {
  const token = await requireAuth(req);
  if (token instanceof Response) return token;

  if (!token.orgId) {
    return NextResponse.json({ message: "Organization access required" }, { status: 403 });
  }

  const canRead = (module) =>
    token.role === "SYS_ADMIN" ||
    (Array.isArray(token.modules) && token.modules.includes(module));

  try {
    await connectDB();

    const orgId = token.orgId;

    // Fetch all counts in parallel for performance
    const [
      totalTenders,
      totalWorkOrders,
      totalPayments,
      totalReceivables,
      totalFundRequests,
      totalEmployees,
      totalClients,
      receivableAgg,
      paymentAgg,
    ] = await Promise.all([
      canRead("tenders") ? TenderInfo.countDocuments({ orgId }) : 0,
      canRead("work-orders") ? WorkOrder.countDocuments({ orgId }) : 0,
      canRead("payments") ? PaymentInfo.countDocuments({ orgId }) : 0,
      canRead("receivables") ? ReceivableInfo.countDocuments({ orgId }) : 0,
      canRead("fund-request") ? FundRequest.countDocuments({ orgId }) : 0,
      canRead("employees") ? Employee.countDocuments({ orgId }) : 0,
      canRead("clients") ? Client.countDocuments({ orgId }) : 0,
      canRead("receivables") ? ReceivableInfo.aggregate([
        { $match: { orgId } },
        { $group: { _id: null, total: { $sum: "$receivableAmount" } } },
      ]) : [],
      canRead("payments") ? PaymentInfo.aggregate([
        { $match: { orgId } },
        { $group: { _id: null, total: { $sum: "$requestAmount" } } },
      ]) : [],
    ]);

    return NextResponse.json({
      totalTenders,
      totalWorkOrders,
      totalPayments,
      totalReceivables,
      totalFundRequests,
      totalEmployees,
      totalClients,
      totalReceivableAmount: receivableAgg[0]?.total ?? 0,
      totalPaymentAmount: paymentAgg[0]?.total ?? 0,
    });
  } catch (err) {
    console.error("[mobile/stats]", err);
    return NextResponse.json(
      { message: "Something went wrong!" },
      { status: 500 },
    );
  }
}
