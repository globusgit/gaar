import { money, validMoney } from "@/lib/receivableCalculation";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import connectDB from "@/lib/mongoose";
import TransactionInfo from "@/models/TransactionInfo";
import PaymentInfo from "@/models/PaymentInfo";
import ReceivableInfo from "@/models/ReceivableInfo";
import TenderInfo from "@/models/TenderInfo";
import WorkOrder from "@/models/WorkOrder";
import FundRequest from "@/models/FundRequest";
import { requireAuth, sanitizeRegex, sanitizeSortField } from "@/lib/apiGuard";
import { logActivity } from "@/lib/activityLog";
import { applyPaymentPaidEffects } from "@/lib/paymentTransactionEffects";
import { emailRequesterForPaymentReceived } from "@/lib/email";

const SAFE_TRANSACTION_FIELDS = [
  "entityType","entityId","amount","txnDate","txnType","paidTo","txnNote",
  "issuedDate","isPDCheque",
];

export async function POST(req) {
  const token = await requireAuth(req);
  if (token instanceof Response) return token;

  const body = await req.json();

  try {
    await connectDB();

    const data = {};
    for (const f of SAFE_TRANSACTION_FIELDS) {
      if (body[f] !== undefined) data[f] = body[f];
    }
    data.orgId = token.orgId;

    const amount = Number(data.amount);
    if (!Number.isFinite(amount) || amount <= 0 || (data.entityType === "RECEIVABLE" && !validMoney(data.amount))) {
      return NextResponse.json(
        { message: "Invalid transaction amount" },
        { status: 400 }
      );
    }

    if (!data.entityId || !["PAYMENT", "RECEIVABLE"].includes(data.entityType)) {
      return NextResponse.json(
        { message: "A valid transaction entity is required" },
        { status: 400 },
      );
    }

    const targetEntity = data.entityType === "PAYMENT"
      ? await PaymentInfo.findOne({ _id: data.entityId, orgId: token.orgId })
      : await ReceivableInfo.findOne({ _id: data.entityId, orgId: token.orgId });

    if (!targetEntity) {
      return NextResponse.json({ message: "Transaction entity not found" }, { status: 404 });
    }

    const isChequeTxn =
      data.entityType === "PAYMENT" &&
      String(data.txnType || "").trim().toLowerCase() === "cheque";
    const isPDCheque = isChequeTxn && !!body.isPDCheque;

    if (isChequeTxn) {
      if (!body.issuedDate) {
        return NextResponse.json(
          { message: "Issued Date is required for Cheque transactions" },
          { status: 400 },
        );
      }
      const issuedDate = new Date(body.issuedDate);
      if (Number.isNaN(issuedDate.getTime())) {
        return NextResponse.json(
          { message: "Enter a valid Issued Date" },
          { status: 400 },
        );
      }
      data.issuedDate = issuedDate;
      data.isPDCheque = isPDCheque;
    }

    // Cheques already issued but not yet cleared reduce the amount that is
    // still genuinely available to commit against - so a payment can't be
    // over-committed across several outstanding PD cheques.
    let pendingChequeTotal = 0;
    if (data.entityType === "PAYMENT") {
      const pendingChequeAgg = await TransactionInfo.aggregate([
        {
          $match: {
            orgId: token.orgId,
            entityType: "PAYMENT",
            entityId: String(data.entityId),
            chequeStatus: "Issued",
          },
        },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]);
      pendingChequeTotal = pendingChequeAgg[0]?.total || 0;
    }

    const availableBalance = data.entityType === "PAYMENT"
      ? Number(targetEntity.balanceAmount || 0) - pendingChequeTotal
      : Number(targetEntity.balanceReceivableAmount || 0);
    if (amount > availableBalance) {
      return NextResponse.json(
        { message: "Transaction amount cannot exceed the outstanding balance" },
        { status: 400 },
      );
    }

    data.amount = amount;
    body.amount = amount;

    // ---- Post-dated cheque: record it, but DO NOT move any money yet. ----
    if (data.entityType === "PAYMENT" && isPDCheque) {
      data.chequeStatus = "Issued";
      const createdTxn = await TransactionInfo.create(data);

      await PaymentInfo.findOneAndUpdate(
        { _id: data.entityId, orgId: token.orgId },
        { $set: { status: "Cheque Issued" } },
        { returnDocument: "after" },
      );

      await logActivity({
        activity: "Cheque Issued",
        description: `Cheque of ₹${amount} recorded as Issued for payment ${data.entityId}`,
        entity: "Payment",
        entityId: String(data.entityId),
        orgId: token.orgId,
        req,
      });

      revalidatePath("/dashboard");
      revalidatePath("/payments");
      revalidatePath(`/payments/edit/${data.entityId}`);

      return NextResponse.json(
        {
          message:
            "Cheque recorded as Issued. It will count as Paid once cleared.",
          data: createdTxn,
        },
        { status: 200 },
      );
    }

    // A non-PD cheque (e.g. a current-dated cheque handed over and already
    // realised) is treated as cleared immediately.
    if (isChequeTxn) {
      data.chequeStatus = "Cleared";
      data.clearedDate = data.txnDate ? new Date(data.txnDate) : new Date();
      data.clearedBy = token.username;
    }

    const createdTxn = await TransactionInfo.create(data);
    if (createdTxn) {
      if (body.entityType === "PAYMENT") {
        const { up, paymentStatus } = await applyPaymentPaidEffects({
          targetEntity,
          createdTxn,
          amount: body.amount,
          orgId: token.orgId,
        });

        if (!up) {
          return NextResponse.json(
            { message: "Payment not found" },
            { status: 404 },
          );
        }

        // Tell the requester the payment was received - fully or partially.
        // Never lets an email problem fail the transaction itself.
        try {
          await emailRequesterForPaymentReceived(
            up,
            createdTxn,
            paymentStatus === "Paid",
            process.env.NEXT_PUBLIC_API_BASE_URL || new URL(req.url).origin,
          );
        } catch (emailError) {
          console.error("Payment email error:", emailError);
        }

        revalidatePath("/dashboard");
        revalidatePath("/payments");
        revalidatePath(`/payments/edit/${body.entityId}`);
      } else if (body.entityType === "RECEIVABLE") {
        const receivableData = targetEntity;

        const balanceReceivableAmount =
          money(Number(receivableData.balanceReceivableAmount || 0) - amount);

        const receivedAmount =
          money(Number(receivableData.receivedAmount || 0) + amount);

        let receivableStatus = "Pending";

        if (Number(balanceReceivableAmount) <= 0) {
          receivableStatus = "Received";
        } else if (
          Number(balanceReceivableAmount) > 0 &&
          Number(receivedAmount) > 0
        ) {
          receivableStatus = "Partially Received";
        }

        const updatedReceivable = await ReceivableInfo.findOneAndUpdate(
          { _id: body.entityId, orgId: token.orgId, updatedAt: receivableData.updatedAt, receivedAmount: receivableData.receivedAmount, balanceReceivableAmount: receivableData.balanceReceivableAmount },
          {
            $set: {
              balanceReceivableAmount,
              receivedAmount,
              status: receivableStatus,
              receivedDate: createdTxn.txnDate || new Date(),
            },
          },
          { returnDocument: "after" },
        );

        if (!updatedReceivable) {
          await TransactionInfo.deleteOne({ _id: createdTxn._id, orgId: token.orgId });
          return NextResponse.json({ message: "This receivable changed. Reload before receiving again." }, { status: 409 });
        }

        if (
          updatedReceivable.type === "BG" ||
          updatedReceivable.type === "EMD"
        ) {
          if (
            updatedReceivable.type === "BG" &&
            receivableStatus === "Received"
          ) {
            await TenderInfo.findOneAndUpdate(
              {
                tenderNo: updatedReceivable.tenderNo,
                orgId: token.orgId,
              },
              {
                $set: {
                  bgRefundStatus: "Refunded",
                  bgRefundDate: updatedReceivable.receivedDate,
                },
              },
              { returnDocument: "after" },
            );
            await WorkOrder.findOneAndUpdate(
              { woNo: updatedReceivable.woNo, orgId: token.orgId },
              { bgReceivedStatus: "Refunded" },
              { returnDocument: "after" },
            );
          }
          if (
            updatedReceivable.type === "EMD" &&
            receivableStatus === "Received"
          ) {
            await TenderInfo.findOneAndUpdate(
              { tenderNo: updatedReceivable.tenderNo, orgId: token.orgId },
              {
                $set: {
                  emdRefundStatus: "Refunded",
                  emdRefundDate: updatedReceivable.receivedDate,
                },
              },
              { returnDocument: "after" },
            );
          }
        }
      }
    }
    return NextResponse.json({ message: "Success!" }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { message: "Something went wrong!" },
      { status: 500 }
    );
  }
}

export async function GET(req) {
  try {
    await connectDB();

    const token = await requireAuth(req);
    if (token instanceof Response) return token;

    const { searchParams } = new URL(req.url);
    const entityType = searchParams.get("entityType");
    const entityId = searchParams.get("entityId");
    const sortField = sanitizeSortField(searchParams.get("sortField") || "createdAt");
    const sortOrder = searchParams.get("sortOrder") === "asc" ? 1 : -1;

    const query = { orgId: token.orgId };
    if (entityId) {
      query.entityId = entityId;
    }
    if (entityType) {
      const escapedType = sanitizeRegex(entityType);
      query.entityType = { $regex: escapedType, $options: "i" };
    }

    const [txns, total] = await Promise.all([
      TransactionInfo.find(query).sort({ [sortField]: sortOrder }),
      TransactionInfo.countDocuments(query),
    ]);
    return NextResponse.json(
      {
        data: txns,
      },
      { status: 200 },
    );
  } catch (err) {
    return NextResponse.json(
      { message: "Something went wrong!" },
      { status: 500 }
    );
  }
}