import { NextResponse } from "next/server";
import connectDB from "@/lib/mongoose";
import TenderInfo from "@/models/TenderInfo";
import WorkOrder from "@/models/WorkOrder";
import PaymentInfo from "@/models/PaymentInfo";
import ReceivableInfo from "@/models/ReceivableInfo";
import FundRequest from "@/models/FundRequest";
import TransactionInfo from "@/models/TransactionInfo";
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

const PARTIAL_STATUSES = ["Partially Paid", "Partial"];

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
        // Partial payments: records whose status is "Partially Paid" / "Partial"
        partialCount: { $sum: { $cond: [{ $in: ["$status", PARTIAL_STATUSES] }, 1, 0] } },
        partialPaid: { $sum: { $cond: [{ $in: ["$status", PARTIAL_STATUSES] }, { $ifNull: ["$paidAmount", 0] }, 0] } },
        partialBalance: { $sum: { $cond: [{ $in: ["$status", PARTIAL_STATUSES] }, { $ifNull: ["$balanceAmount", 0] }, 0] } },
      },
    },
  ]);
  const s = agg[0] || {};
  return {
    count: s.count || 0,
    total: s.total || 0,
    paid: s.paid || 0,
    pending: s.pending || 0,
    partialCount: s.partialCount || 0,
    partialPaid: s.partialPaid || 0,
    partialBalance: s.partialBalance || 0,
  };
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

// Shape used by the dialog's "Payments" tab
const toPaymentsTab = (p) => ({
  count: p.count,
  total: p.total,
  paid: p.paid,
  pending: p.pending,
  partialCount: p.partialCount,
  partialPaid: p.partialPaid,
  partialBalance: p.partialBalance,
});

// Shape used by the dialog's "Receivables" tab
const toReceivablesTab = (r) => ({
  count: r.count,
  total: r.total,
  received: r.received,
  receivable: r.pending,
});

const EMPTY_PAYMENTS = { count: 0, total: 0, paid: 0, pending: 0, partialCount: 0, partialPaid: 0, partialBalance: 0 };
const EMPTY_RECEIVABLES = { count: 0, total: 0, received: 0, pending: 0 };

// Query that links a record to its WO (preferred) or Tender; null when it has neither
const linkQuery = (orgId, woNo, tenderNo) => {
  if (woNo) return { orgId, woNo: refMatch(woNo) };
  if (tenderNo) return { orgId, tenderNo: refMatch(tenderNo) };
  return null;
};

// Upper limits so a popup never pulls an unbounded number of rows
const MAX_RECORDS = 200;
const MAX_TXNS = 2000;

const toIso = (d) => (d ? new Date(d).toISOString() : null);

// Group transactions by the record (entityId) they belong to
function groupTxns(txns) {
  const map = new Map();
  for (const t of txns) {
    const key = String(t.entityId);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push({
      id: String(t._id),
      date: toIso(t.txnDate),
      amount: num(t.amount),
      mode: t.txnType || "",
      party: t.paidTo || "",
      note: t.txnNote || "",
      chequeStatus: t.chequeStatus || "",
    });
  }
  return map;
}

// A cheque that is issued but not yet cleared has not actually moved any money
const isCounted = (t) => t.chequeStatus !== "Issued";

/**
 * Payment records in scope, each with its payment transactions (every time a
 * payment was made). Returns { records, timesPaid }.
 */
async function listPayments(query) {
  if (!query) return { records: [], timesPaid: 0 };
  const docs = await PaymentInfo.find(query).sort({ createdAt: -1 }).limit(MAX_RECORDS).lean();
  const ids = docs.map((d) => String(d._id));
  const txns = ids.length
    ? await TransactionInfo.find({ orgId: query.orgId, entityType: "PAYMENT", entityId: { $in: ids } })
        .sort({ txnDate: -1 })
        .limit(MAX_TXNS)
        .lean()
    : [];
  const byId = groupTxns(txns);

  let timesPaid = 0;
  const records = docs.map((d) => {
    const transactions = byId.get(String(d._id)) || [];
    const counted = transactions.filter(isCounted).length;
    timesPaid += counted;
    return {
      id: String(d._id),
      requestNo: d.requestNo || "",
      description: d.description || "",
      paymentType: d.paymentType || "",
      status: d.status || "",
      paymentTo: d.paymentTo || "",
      requestAmount: num(d.requestAmount),
      paidAmount: num(d.paidAmount),
      balanceAmount: num(d.balanceAmount),
      requestedDate: toIso(d.requestedDate),
      dueDate: toIso(d.dueDate),
      paidDate: toIso(d.paidDate),
      timesPaid: counted,
      transactions,
    };
  });
  return { records, timesPaid };
}

/**
 * Receivable records in scope, each with its receipt transactions (every time
 * an amount was received). Returns { records, timesReceived }.
 */
async function listReceivables(query) {
  if (!query) return { records: [], timesReceived: 0 };
  const docs = await ReceivableInfo.find(query).sort({ createdAt: -1 }).limit(MAX_RECORDS).lean();
  const ids = docs.map((d) => String(d._id));
  const txns = ids.length
    ? await TransactionInfo.find({ orgId: query.orgId, entityType: "RECEIVABLE", entityId: { $in: ids } })
        .sort({ txnDate: -1 })
        .limit(MAX_TXNS)
        .lean()
    : [];
  const byId = groupTxns(txns);

  let timesReceived = 0;
  const records = docs.map((d) => {
    const transactions = byId.get(String(d._id)) || [];
    timesReceived += transactions.length;
    return {
      id: String(d._id),
      type: d.type || "",
      description: d.description || "",
      status: d.status || "",
      paymentFrom: d.paymentFrom || "",
      invoiceNo: d.invoiceNo || "",
      receivableAmount: num(d.receivableAmount),
      receivedAmount: num(d.receivedAmount),
      balanceReceivableAmount: num(d.balanceReceivableAmount),
      receivedDate: toIso(d.receivedDate),
      dueDate: toIso(d.dueDate),
      timesReceived: transactions.length,
      transactions,
    };
  });
  return { records, timesReceived };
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
    // Queries that scope the Payments / Receivables record lists of the popup
    let payQuery = null;
    let recQuery = null;

    // ── Tender No ──────────────────────────────────────────────────────────
    if (type === "tender") {
      const tender = await findByRef(TenderInfo, orgId, "tenderNo", ref);
      const [payments, receivables] = await Promise.all([
        sumPayments({ orgId, tenderNo: refMatch(ref) }),
        sumReceivables({ orgId, tenderNo: refMatch(ref) }),
      ]);
      payQuery = { orgId, tenderNo: refMatch(ref) };
      recQuery = { orgId, tenderNo: refMatch(ref) };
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
        paymentsTab: toPaymentsTab(payments),
        receivablesTab: toReceivablesTab(receivables),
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
      payQuery = { orgId, woNo: refMatch(ref) };
      recQuery = { orgId, woNo: refMatch(ref) };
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
        paymentsTab: toPaymentsTab(payments),
        receivablesTab: toReceivablesTab(receivables),
      };
    }

    // ── Payment Request No ─────────────────────────────────────────────────
    else if (type === "payment") {
      const p = await findByRef(PaymentInfo, orgId, "requestNo", ref);
      const ownPayments = await sumPayments({ orgId, requestNo: refMatch(ref) });
      const linkedRecQuery = linkQuery(orgId, p?.woNo, p?.tenderNo);
      const linkedReceivables = linkedRecQuery ? await sumReceivables(linkedRecQuery) : EMPTY_RECEIVABLES;
      payQuery = { orgId, requestNo: refMatch(ref) };
      recQuery = linkedRecQuery;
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
        paymentsTab: toPaymentsTab(ownPayments),
        receivablesTab: toReceivablesTab(linkedReceivables),
      };
    }

    // ── Receivable (by record id) ──────────────────────────────────────────
    else if (type === "receivable") {
      const r = await ReceivableInfo.findOne({ orgId, _id: ref }).lean();
      const linkedPayQuery = linkQuery(orgId, r?.woNo, r?.tenderNo);
      const linkedPayments = linkedPayQuery ? await sumPayments(linkedPayQuery) : EMPTY_PAYMENTS;
      payQuery = linkedPayQuery;
      recQuery = r ? { orgId, _id: r._id } : null;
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
        paymentsTab: toPaymentsTab(linkedPayments),
        receivablesTab: toReceivablesTab({
          count: r ? 1 : 0,
          total: num(r?.receivableAmount),
          received: num(r?.receivedAmount),
          pending: num(r?.balanceReceivableAmount),
        }),
      };
    }

    // ── Fund Request FR No ─────────────────────────────────────────────────
    else if (type === "fund-request") {
      const fr = await findByRef(FundRequest, orgId, "frNo", ref);
      const payments = await sumPayments({ orgId, requestNo: refMatch(ref) });
      const frRecQuery = linkQuery(orgId, fr?.woNo, fr?.tenderNo);
      const frReceivables = frRecQuery ? await sumReceivables(frRecQuery) : EMPTY_RECEIVABLES;
      payQuery = { orgId, requestNo: refMatch(ref) };
      recQuery = frRecQuery;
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
        paymentsTab: toPaymentsTab(payments),
        receivablesTab: toReceivablesTab(frReceivables),
      };
    } else {
      return NextResponse.json({ message: "Unsupported type" }, { status: 400 });
    }

    // Attach the record-by-record lists (with every payment / receipt made)
    const [paymentList, receivableList] = await Promise.all([
      listPayments(payQuery),
      listReceivables(recQuery),
    ]);
    result.paymentsTab = { ...result.paymentsTab, ...paymentList };
    result.receivablesTab = { ...result.receivablesTab, ...receivableList };

    return NextResponse.json({ ref, type, fees: [], ...result });
  } catch (err) {
    console.error("Reports amount-summary error:", err);
    return NextResponse.json({ message: "Something went wrong!" }, { status: 500 });
  }
}