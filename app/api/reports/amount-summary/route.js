import { NextResponse } from "next/server";
import connectDB from "@/lib/mongoose";
import TenderInfo from "@/models/TenderInfo";
import WorkOrder from "@/models/WorkOrder";
import PaymentInfo from "@/models/PaymentInfo";
import ReceivableInfo from "@/models/ReceivableInfo";
import FundRequest from "@/models/FundRequest";
import { requireAuth } from "@/lib/apiGuard";

const num = (v) => Number(v || 0);
const clamp = (v) => Math.max(0, num(v));

// Escape user input for safe use inside a RegExp
const escapeRegex = (v) => String(v).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Case-insensitive, whitespace-tolerant matcher for a reference number
const refMatch = (ref) => ({ $regex: `^\\s*${escapeRegex(ref)}\\s*$`, $options: "i" });

// Find one record by reference number: exact match first, then a
// case-insensitive / whitespace-tolerant match so records linked with a
// slightly different spelling still resolve to their tender / work order.
async function findByRef(Model, orgId, field, ref) {
  const exact = await Model.findOne({ orgId, [field]: ref }).lean();
  if (exact) return exact;
  return Model.findOne({
    orgId,
    [field]: { $regex: `^\\s*${escapeRegex(ref)}\\s*$`, $options: "i" },
  }).lean();
}

// Build a list of fee/deposit rows, keeping only the ones that have an amount
function buildFees(rows) {
  return rows
    .filter((r) => num(r.amount) > 0)
    .map((r) => ({ label: r.label, amount: num(r.amount), status: r.status || "" }));
}

async function sumPayments(query) {
  const agg = await PaymentInfo.aggregate([
    { $match: query },
    {
      $group: {
        _id: null,
        count: { $sum: 1 },
        total: { $sum: { $ifNull: ["$requestAmount", 0] } },
        paid: { $sum: { $ifNull: ["$paidAmount", 0] } },
        pending: { $sum: { $ifNull: ["$balanceAmount", 0] } },
      },
    },
  ]);
  const s = agg[0] || {};
  return { count: s.count || 0, total: s.total || 0, paid: s.paid || 0, pending: s.pending || 0 };
}

async function sumReceivables(query) {
  const agg = await ReceivableInfo.aggregate([
    { $match: query },
    {
      $group: {
        _id: null,
        count: { $sum: 1 },
        total: { $sum: { $ifNull: ["$receivableAmount", 0] } },
        received: { $sum: { $ifNull: ["$receivedAmount", 0] } },
        pending: { $sum: { $ifNull: ["$balanceReceivableAmount", 0] } },
      },
    },
  ]);
  const s = agg[0] || {};
  return { count: s.count || 0, total: s.total || 0, received: s.received || 0, pending: s.pending || 0 };
}

/**
 * GET /api/reports/amount-summary?type=<tender|work-order|payment|receivable|fund-request>&ref=<number or id>
 * Returns { title, refLabel, totalValue, pendingAmount, receivedAmount, receivedLabel, pendingLabel, status, related[] }
 */
export async function GET(req) {
  const token = await requireAuth(req);
  if (token instanceof Response) return token;

  try {
    await connectDB();
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type") || "";
    const ref = (searchParams.get("ref") || "").trim();
    const orgId = token.orgId;

    if (!type || !ref) {
      return NextResponse.json({ message: "type and ref are required" }, { status: 400 });
    }

    let result = null;

    // ── Tender No ──────────────────────────────────────────────────────────
    if (type === "tender") {
      const tender = await findByRef(TenderInfo, orgId, "tenderNo", ref);
      const [payments, receivables] = await Promise.all([
        sumPayments({ orgId, tenderNo: refMatch(ref) }),
        sumReceivables({ orgId, tenderNo: refMatch(ref) }),
      ]);
      const totalValue = num(tender?.tenderValue);
      result = {
        refLabel: "Tender No",
        title: tender?.description || "",
        status: tender?.status || "",
        totalValue,
        receivedAmount: receivables.received,
        pendingAmount: clamp(totalValue - receivables.received),
        receivedLabel: "Received Amount",
        pendingLabel: "Pending Amount",
        fees: buildFees([
          { label: "EMD", amount: tender?.emdAmount, status: tender?.emdPaymentStatus },
          { label: "BG Amount", amount: tender?.bgAmount, status: tender?.bgPaymentStatus },
          { label: "Document Fee", amount: tender?.documentFee, status: tender?.documentFeePaymentStatus },
          { label: "Transaction Fee", amount: tender?.transactionFee, status: tender?.transactionFeePaymentStatus },
          { label: "Corpus Fund", amount: tender?.corpusFund, status: tender?.corpusFundPaymentStatus },
        ]),
        related: [
          { label: "Receivables", count: receivables.count, total: receivables.total, done: receivables.received, pending: receivables.pending, doneLabel: "Received" },
          { label: "Payments", count: payments.count, total: payments.total, done: payments.paid, pending: payments.pending, doneLabel: "Paid" },
        ],
      };
    }

    // ── WO No ──────────────────────────────────────────────────────────────
    else if (type === "work-order") {
      const wo = await findByRef(WorkOrder, orgId, "woNo", ref);
      const [payments, receivables, linkedTender] = await Promise.all([
        sumPayments({ orgId, woNo: refMatch(ref) }),
        sumReceivables({ orgId, woNo: refMatch(ref) }),
        wo?.tenderNo ? findByRef(TenderInfo, orgId, "tenderNo", wo.tenderNo) : Promise.resolve(null),
      ]);
      const totalValue = num(wo?.woValue);
      result = {
        refLabel: "WO No",
        title: wo?.woTitle || "",
        status: wo?.status || "",
        totalValue,
        receivedAmount: receivables.received,
        pendingAmount: clamp(totalValue - receivables.received),
        receivedLabel: "Received Amount",
        pendingLabel: "Pending Amount",
        // Work order's own BG, plus any deposits/fees carried by its linked tender
        fees: buildFees([
          { label: "BG Amount", amount: wo?.bgAmount, status: wo?.bgReceivedStatus },
          { label: "Tender EMD", amount: linkedTender?.emdAmount, status: linkedTender?.emdPaymentStatus },
          { label: "Tender BG", amount: linkedTender?.bgAmount, status: linkedTender?.bgPaymentStatus },
          { label: "Tender Document Fee", amount: linkedTender?.documentFee, status: linkedTender?.documentFeePaymentStatus },
          { label: "Tender Transaction Fee", amount: linkedTender?.transactionFee, status: linkedTender?.transactionFeePaymentStatus },
          { label: "Tender Corpus Fund", amount: linkedTender?.corpusFund, status: linkedTender?.corpusFundPaymentStatus },
        ]),
        related: [
          { label: "Receivables", count: receivables.count, total: receivables.total, done: receivables.received, pending: receivables.pending, doneLabel: "Received" },
          { label: "Payments", count: payments.count, total: payments.total, done: payments.paid, pending: payments.pending, doneLabel: "Paid" },
        ],
      };
    }

    // ── Payment Request No ─────────────────────────────────────────────────
    else if (type === "payment") {
      const p = await findByRef(PaymentInfo, orgId, "requestNo", ref);
      result = {
        refLabel: "Request No",
        title: p?.description || "",
        status: p?.status || "",
        totalValue: num(p?.requestAmount),
        receivedAmount: num(p?.paidAmount),
        pendingAmount: num(p?.balanceAmount),
        receivedLabel: "Received (Paid) Amount",
        pendingLabel: "Pending Amount",
        related: [],
      };
    }

    // ── Receivable (by record id) ──────────────────────────────────────────
    else if (type === "receivable") {
      const r = await ReceivableInfo.findOne({ orgId, _id: ref }).lean();
      result = {
        refLabel: "Receivable",
        title: r?.description || "",
        status: r?.status || "",
        totalValue: num(r?.receivableAmount),
        receivedAmount: num(r?.receivedAmount),
        pendingAmount: num(r?.balanceReceivableAmount),
        receivedLabel: "Received Amount",
        pendingLabel: "Pending Amount",
        related: [],
      };
    }

    // ── Fund Request FR No ─────────────────────────────────────────────────
    else if (type === "fund-request") {
      const fr = await findByRef(FundRequest, orgId, "frNo", ref);
      const payments = await sumPayments({ orgId, requestNo: refMatch(ref) });
      const totalValue = num(fr?.amount);
      const paid = payments.paid;
      result = {
        refLabel: "FR No",
        title: fr?.description || "",
        status: fr?.status || "",
        totalValue,
        receivedAmount: paid,
        pendingAmount: clamp(totalValue - paid),
        receivedLabel: "Received (Paid) Amount",
        pendingLabel: "Pending Amount",
        related: [
          { label: "Linked Payments", count: payments.count, total: payments.total, done: payments.paid, pending: payments.pending, doneLabel: "Paid" },
        ],
      };
    } else {
      return NextResponse.json({ message: "Unsupported type" }, { status: 400 });
    }

    return NextResponse.json({ ref, type, fees: [], ...result });
  } catch (err) {
    console.error("Reports amount-summary error:", err);
    return NextResponse.json({ message: "Something went wrong!" }, { status: 500 });
  }
}
