import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import connectDB from "@/lib/mongoose";
import TransactionInfo from "@/models/TransactionInfo";
import PaymentInfo from "@/models/PaymentInfo";
import Employee from "@/models/Employee";
import { requireAuth, requireOrgScope } from "@/lib/apiGuard";
import { logActivity } from "@/lib/activityLog";
import { applyPaymentPaidEffects } from "@/lib/paymentTransactionEffects";
import { emailRequesterForPaymentReceived } from "@/lib/email";

// Approves ("clears") a cheque that was previously recorded as Issued.
// Only once this runs does the cheque amount get moved from
// balanceAmount -> paidAmount, which is what feeds the dashboard's Paid /
// Pending cards. Until then the amount stays counted as Pending.
export async function POST(req, { params }) {
  const token = await requireAuth(req);
  if (token instanceof Response) return token;

  try {
    await connectDB();
    const { id } = await params;

    const txn = await TransactionInfo.findOne({ _id: id, orgId: token.orgId });
    if (!txn) {
      return NextResponse.json({ message: "Transaction not found" }, { status: 404 });
    }

    if (txn.entityType !== "PAYMENT") {
      return NextResponse.json(
        { message: "Only payment cheque transactions can be cleared here" },
        { status: 400 },
      );
    }

    if (txn.chequeStatus !== "Issued") {
      return NextResponse.json(
        { message: "This cheque is not pending clearance" },
        { status: 400 },
      );
    }

    const payment = await PaymentInfo.findOne({ _id: txn.entityId, orgId: token.orgId });
    if (!payment) {
      return NextResponse.json({ message: "Payment not found" }, { status: 404 });
    }

    const scope = await requireOrgScope(req, payment.orgId, token.orgId);
    if (scope instanceof Response) return scope;

    if (token.role !== "ADMIN" && token.role !== "SYS_ADMIN") {
      const employee = await Employee.findOne({
        $or: [{ empId: token.username }, { phone: token.username }],
        orgId: token.orgId,
      }).lean();

      if (!employee || payment.requestedById !== employee._id.toString()) {
        return NextResponse.json({ message: "Forbidden: Access denied" }, { status: 403 });
      }
    }

    const { up, paymentStatus } = await applyPaymentPaidEffects({
      targetEntity: payment,
      createdTxn: txn,
      amount: Number(txn.amount),
      orgId: token.orgId,
      partialStatusLabel: "Cheque Cleared",
    });

    if (!up) {
      return NextResponse.json({ message: "Payment not found" }, { status: 404 });
    }

    txn.chequeStatus = "Cleared";
    txn.clearedDate = new Date();
    txn.clearedBy = token.username;
    await txn.save();

    await logActivity({
      activity: "Cheque Cleared",
      description: `Cheque of ₹${txn.amount} cleared for payment ${payment.requestNo || payment._id}. Status: ${paymentStatus}`,
      entity: "Payment",
      entityId: payment._id.toString(),
      orgId: payment.orgId,
      req,
    });

    revalidatePath("/dashboard");
    revalidatePath("/payments");
    revalidatePath(`/payments/edit/${payment._id}`);

    // The cheque amount is only now counted as paid, so this is when the
    // requester is told - fully or partially. Email problems never fail clearance.
    try {
      await emailRequesterForPaymentReceived(
        up,
        txn,
        paymentStatus === "Paid",
        process.env.NEXT_PUBLIC_API_BASE_URL || new URL(req.url).origin,
        { chequeCleared: true },
      );
    } catch (emailError) {
      console.error("Cheque cleared email error:", emailError);
    }

    return NextResponse.json(
      { message: "Cheque cleared successfully", data: { transaction: txn, payment: up } },
      { status: 200 },
    );
  } catch (error) {
    console.error("Cheque clearance error:", error);
    return NextResponse.json({ message: "Unable to clear cheque" }, { status: 500 });
  }
}