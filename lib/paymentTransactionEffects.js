import PaymentInfo from "@/models/PaymentInfo";
import ReceivableInfo from "@/models/ReceivableInfo";
import TenderInfo from "@/models/TenderInfo";
import FundRequest from "@/models/FundRequest";

const TENDER_FIELD_MAP = {
  BG: { date: "bgPaymentDate", status: "bgPaymentStatus" },
  EMD: { date: "emdPaymentDate", status: "emdPaymentStatus" },
  "Transaction Fee": {
    date: "transactionFeePaymentDate",
    status: "transactionFeePaymentStatus",
  },
  "Corpus Fund": {
    date: "corpusFundPaymentDate",
    status: "corpusFundPaymentStatus",
  },
  "Document Fee": {
    date: "documentFeePaymentDate",
    status: "documentFeePaymentStatus",
  },
};

/**
 * Moves money on a PaymentInfo record (decrements balanceAmount, increments
 * paidAmount) and runs every downstream side effect (Fund Request status,
 * Tender payment tracking, auto-created Receivables for BG/EMD).
 *
 * This is only ever called at the moment an amount is *actually* considered
 * paid - i.e. immediately for normal transactions, or later, when a
 * post-dated cheque is approved/cleared.
 *
 * @param {Object} params
 * @param {Object} params.targetEntity - The PaymentInfo document (pre-update balance/paid values).
 * @param {Object} params.createdTxn - The TransactionInfo document driving this update.
 * @param {number} params.amount - Amount being applied as paid.
 * @param {string} params.orgId
 * @param {string} [params.partialStatusLabel="Partially Paid"] - Status to use when balance remains > 0.
 */
export async function applyPaymentPaidEffects({
  targetEntity,
  createdTxn,
  amount,
  orgId,
  partialStatusLabel = "Partially Paid",
}) {
  const balanceAmount = Number(targetEntity.balanceAmount) - Number(amount);

  const paymentStatus = Number(balanceAmount) <= 0 ? "Paid" : partialStatusLabel;

  const up = await PaymentInfo.findOneAndUpdate(
    { _id: targetEntity._id, orgId },
    {
      $inc: {
        balanceAmount: -amount,
        paidAmount: +amount,
      },
      $set: {
        status: paymentStatus,
      },
    },
    { returnDocument: "after" },
  );

  if (up) {
    await FundRequest.findOneAndUpdate(
      { frNo: up.requestNo, orgId },
      { status: paymentStatus },
      { returnDocument: "after" },
    );

    const tenderField = TENDER_FIELD_MAP[up.paymentType];
    if (tenderField) {
      await TenderInfo.findOneAndUpdate(
        { tenderNo: up.tenderNo, orgId },
        {
          [tenderField.date]: createdTxn.txnDate,
          [tenderField.status]: paymentStatus,
        },
      );
    }

    if (
      (up.paymentType === "BG" || up.paymentType === "EMD") &&
      Number(up.balanceAmount) === 0
    ) {
      await ReceivableInfo.create({
        type: up.paymentType,
        woNo: up.woNo,
        woTitle: up.woTitle,
        description: up.description,
        receivableAmount: up.requestAmount,
        balanceReceivableAmount: up.requestAmount,
        receivedAmount: 0,
        vertical: up.vertical,
        subVertical: up.subVertical,
        paymentFrom: up.paymentTo,
        owner: "System",
        status: "Pending",
        receivedDate: up.receivedDate,
        invoiceNo: null,
        dueDate: null,
        tenderNo: up.tenderNo,
        tenderDesc: up.tenderDesc,
        state: up.state,
        orgId: up.orgId,
      });
    }
  }

  return { up, paymentStatus };
}