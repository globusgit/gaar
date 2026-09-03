import { NextResponse } from "next/server";
import connectDB from "@/lib/mongoose";
import PaymentInfo from "@/models/PaymentInfo";
import Employee from "@/models/Employee";
import { logActivity } from "@/lib/activityLog";
import { requireAuth, requireOrgScope } from "@/lib/apiGuard";

const BANK_FEE_PAYMENT_TYPES = new Set([
  "bg",
  "emd",
  "corpus fund",
  "document fee",
  "transaction fee",
]);

export async function POST(req, { params }) {
  const token = await requireAuth(req);
  if (token instanceof Response) return token;

  try {
    await connectDB();
    const { id } = await params;
    const body = await req.json();
    const amount = Number(body.amount);
    const notes = typeof body.notes === "string" ? body.notes.trim() : "";

    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json(
        { message: "Enter a valid Bank Fee amount" },
        { status: 400 },
      );
    }

    const payment = await PaymentInfo.findById(id);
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

    if (!BANK_FEE_PAYMENT_TYPES.has(String(payment.paymentType).trim().toLowerCase())) {
      return NextResponse.json(
        { message: "Bank Fee is not available for this payment type" },
        { status: 400 },
      );
    }

    const bankFee = { amount, notes, createdAt: new Date() };
    const updated = await PaymentInfo.findOneAndUpdate(
      { _id: id, orgId: token.orgId },
      {
        $push: { bankFees: bankFee },
        $inc: { requestAmount: amount, paidAmount: amount },
      },
      { returnDocument: "after" },
    );

    await logActivity({
      activity: "Bank Fee Added",
      description: `Bank Fee of ₹${amount} added to payment ${payment.requestNo || payment._id}`,
      entity: "Payment",
      entityId: payment._id.toString(),
      orgId: payment.orgId,
      req,
    });

    return NextResponse.json(
      { message: "Bank Fee added successfully", data: updated },
      { status: 201 },
    );
  } catch (error) {
    console.error("Bank Fee creation error:", error);
    return NextResponse.json(
      { message: "Unable to add Bank Fee" },
      { status: 500 },
    );
  }
}
