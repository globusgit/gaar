import { NextResponse } from "next/server";
import connectDB from "@/lib/mongoose";
import TenderInfo from "@/models/TenderInfo";
import WorkOrder from "@/models/WorkOrder";
import PaymentInfo from "@/models/PaymentInfo";
import ReceivableInfo from "@/models/ReceivableInfo";
import FundRequest from "@/models/FundRequest";
import Task from "@/models/Task";
import Employee from "@/models/Employee";
import { requireAuth } from "@/lib/apiGuard";
import { buildPersonPhotoMap, attachPersonPhotosToList } from "@/lib/personPhoto";

// Escape user input for safe use inside a RegExp (reference numbers contain ( ) / . & etc.)
const escapeRegex = (v) => String(v).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Exact match on a reference number, tolerant of extra spaces and letter case.
// The dropdown lists trimmed values, so a stored value such as " WO-1 " must still match.
const refMatch = (v) => ({ $regex: `^\\s*${escapeRegex(v)}\\s*$`, $options: "i" });

// Like refMatch, but for names: also tolerates repeated spaces between words
const nameMatch = (v) => ({
  $regex: `^\\s*${String(v).trim().split(/\s+/).map(escapeRegex).join("\\s+")}\\s*$`,
  $options: "i",
});

/**
 * Build a date filter for the given field, period, or custom range.
 * period: "weekly" | "monthly" | "custom"
 */
function buildDateFilter(field, period, startDate, endDate) {
  const now = new Date();
  if (period === "weekly") {
    const start = new Date(now);
    start.setDate(now.getDate() - 6);
    start.setHours(0, 0, 0, 0);
    const end = new Date(now);
    end.setHours(23, 59, 59, 999);
    return { [field]: { $gte: start, $lte: end } };
  }
  if (period === "monthly") {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
    return { [field]: { $gte: start, $lte: end } };
  }
  if (period === "yearly") {
    const start = new Date(now.getFullYear(), 0, 1);
    start.setHours(0, 0, 0, 0);
    const end = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
    return { [field]: { $gte: start, $lte: end } };
  }
  if (period === "custom" && startDate && endDate) {
    const start = new Date(startDate);
    start.setHours(0, 0, 0, 0);
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
    return { [field]: { $gte: start, $lte: end } };
  }
  return {};
}

// ─── Pie-chart breakdown per module ───────────────────────────────────────────
// Every report shows a pie chart. `group` is the field the pie is split by and
// `metrics` are the values a slice can be sized by (the page has a toggle when
// there is more than one). A metric without `field` simply counts records.
const BREAKDOWNS = {
  tenders: {
    Model: TenderInfo,
    group: "vertical",
    title: "Tenders by Vertical",
    fallback: "Unassigned",
    metrics: [
      { key: "value", label: "Value", field: "tenderValue", currency: true },
      { key: "count", label: "Count" },
    ],
  },
  "work-orders": {
    Model: WorkOrder,
    group: "vertical",
    title: "Work Orders by Vertical",
    fallback: "Unassigned",
    metrics: [
      { key: "value", label: "Value", field: "woValue", currency: true },
      { key: "count", label: "Count" },
    ],
  },
  payments: {
    Model: PaymentInfo,
    group: "vertical",
    title: "Payments by Vertical",
    fallback: "Unassigned",
    metrics: [
      { key: "paid", label: "Paid", field: "paidAmount", currency: true },
      { key: "requested", label: "Requested", field: "requestAmount", currency: true },
    ],
  },
  receivables: {
    Model: ReceivableInfo,
    group: "vertical",
    title: "Receivables by Vertical",
    fallback: "Unassigned",
    metrics: [
      { key: "received", label: "Received", field: "receivedAmount", currency: true },
      { key: "receivable", label: "Receivable", field: "receivableAmount", currency: true },
    ],
  },
  "fund-requests": {
    Model: FundRequest,
    group: "vertical",
    title: "Fund Requests by Vertical",
    fallback: "Unassigned",
    metrics: [
      { key: "amount", label: "Amount", field: "amount", currency: true },
      { key: "count", label: "Count" },
    ],
  },
  tasks: {
    Model: Task,
    group: "taskVertical",
    title: "Tasks by Vertical",
    fallback: "Unassigned",
    metrics: [{ key: "count", label: "Tasks" }],
  },
  // Employees have no vertical, so they are split by designation.
  employees: {
    Model: Employee,
    group: "designation",
    title: "Employees by Designation",
    fallback: "Not specified",
    metrics: [{ key: "count", label: "Employees" }],
  },
};

// Groups the records of the current report (same filters as the table) for the pie chart.
// Blank / missing group values are merged into one bucket named `fallback`.
async function buildBreakdown(moduleName, query) {
  const cfg = BREAKDOWNS[moduleName];
  if (!cfg || !query) return { breakdown: [], breakdownMeta: null };

  const groupStage = { _id: { $ifNull: [`$${cfg.group}`, ""] }, count: { $sum: 1 } };
  for (const m of cfg.metrics) {
    if (m.field) groupStage[m.key] = { $sum: { $ifNull: [`$${m.field}`, 0] } };
  }
  const rows = await cfg.Model.aggregate([{ $match: query }, { $group: groupStage }]);

  const merged = new Map();
  for (const row of rows) {
    const name = String(row._id || "").trim() || cfg.fallback;
    const entry = merged.get(name) || { name, count: 0 };
    entry.count += row.count || 0;
    for (const m of cfg.metrics) {
      if (m.field) entry[m.key] = (entry[m.key] || 0) + (row[m.key] || 0);
    }
    merged.set(name, entry);
  }

  const sortKey = cfg.metrics[0].field ? cfg.metrics[0].key : "count";
  const breakdown = Array.from(merged.values()).sort((a, b) => (b[sortKey] || 0) - (a[sortKey] || 0));
  return {
    breakdown,
    breakdownMeta: {
      title: cfg.title,
      metrics: cfg.metrics.map((m) => ({ key: m.key, label: m.label, currency: !!m.currency })),
    },
  };
}

export async function GET(req) {
  const token = await requireAuth(req);
  if (token instanceof Response) return token;

  try {
    await connectDB();

    const { searchParams } = new URL(req.url);
    const orgId = token.orgId;
    const moduleName = searchParams.get("module") || "tenders";
    const period = searchParams.get("period") || "monthly"; // weekly | monthly | custom | all
    const startDate = searchParams.get("startDate") || null;
    const endDate = searchParams.get("endDate") || null;
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "50");
    const skip = (page - 1) * limit;

    // Extra filters
    const statusFilter = searchParams.get("status") || "";
    const woNoFilter = searchParams.get("woNo") || "";
    const tenderNoFilter = searchParams.get("tenderNo") || "";
    const verticalFilter = searchParams.get("vertical") || "";
    const subVerticalFilter = searchParams.get("subVertical") || "";
    // Specific record picked from the Reports page's searchable dropdown
    // (Tender No / WO No / Request No / FR No / Task ID / Emp ID ...)
    const refNoFilter = (searchParams.get("refNo") || "").trim();

    const baseQuery = { orgId };

    let data = [];
    let total = 0;
    let summary = {};
    // The filtered query of whichever module runs below - used for the pie chart
    let breakdownQuery = null;

    // ─── TENDERS ──────────────────────────────────────────────────────────────
    if (moduleName === "tenders") {
      const dateFilter = period !== "all" ? buildDateFilter("tenderDate", period, startDate, endDate) : {};
      const query = { ...baseQuery, ...dateFilter };
      breakdownQuery = query;
      if (statusFilter) query.status = statusFilter;
      if (verticalFilter) query.vertical = verticalFilter;
      if (subVerticalFilter) query.subVertical = subVerticalFilter;
      if (refNoFilter) query.tenderNo = refMatch(refNoFilter);

      [data, total] = await Promise.all([
        TenderInfo.find(query)
          .sort({ tenderDate: -1, createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        TenderInfo.countDocuments(query),
      ]);

      const agg = await TenderInfo.aggregate([
        { $match: query },
        {
          $group: {
            _id: null,
            totalValue: { $sum: { $ifNull: ["$tenderValue", 0] } },
            totalEMD: { $sum: { $ifNull: ["$emdAmount", 0] } },
            totalBG: { $sum: { $ifNull: ["$bgAmount", 0] } },
            count: { $sum: 1 },
            won: { $sum: { $cond: [{ $eq: ["$status", "Won"] }, 1, 0] } },
            lost: { $sum: { $cond: [{ $eq: ["$status", "Lost"] }, 1, 0] } },
            disqualified: { $sum: { $cond: [{ $eq: ["$status", "Disqualified"] }, 1, 0] } },
            cancelled: { $sum: { $cond: [{ $eq: ["$status", "Cancelled"] }, 1, 0] } },
            draft: { $sum: { $cond: [{ $eq: ["$status", "Draft"] }, 1, 0] } },
          },
        },
      ]);
      const s = agg[0] || {};
      summary = {
        total: s.count || 0,
        totalValue: s.totalValue || 0,
        totalEMD: s.totalEMD || 0,
        totalBG: s.totalBG || 0,
        won: s.won || 0,
        lost: s.lost || 0,
        disqualified: s.disqualified || 0,
        cancelled: s.cancelled || 0,
        draft: s.draft || 0,
      };
    }

    // ─── WORK ORDERS ──────────────────────────────────────────────────────────
    else if (moduleName === "work-orders") {
      const dateFilter = period !== "all" ? buildDateFilter("woDate", period, startDate, endDate) : {};
      const query = { ...baseQuery, ...dateFilter };
      breakdownQuery = query;
      if (statusFilter) query.status = statusFilter;
      if (tenderNoFilter) query.tenderNo = { $regex: tenderNoFilter, $options: "i" };
      if (verticalFilter) query.vertical = verticalFilter;
      if (subVerticalFilter) query.subVertical = subVerticalFilter;
      if (refNoFilter) query.woNo = refMatch(refNoFilter);

      [data, total] = await Promise.all([
        WorkOrder.find(query)
          .sort({ woDate: -1, createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        WorkOrder.countDocuments(query),
      ]);

      const agg = await WorkOrder.aggregate([
        { $match: query },
        {
          $group: {
            _id: null,
            totalValue: { $sum: { $ifNull: ["$woValue", 0] } },
            totalBG: { $sum: { $ifNull: ["$bgAmount", 0] } },
            count: { $sum: 1 },
            active: { $sum: { $cond: [{ $eq: ["$status", "Active"] }, 1, 0] } },
            completed: { $sum: { $cond: [{ $eq: ["$status", "Completed"] }, 1, 0] } },
            onHold: { $sum: { $cond: [{ $eq: ["$status", "On Hold"] }, 1, 0] } },
          },
        },
      ]);
      const s = agg[0] || {};
      summary = {
        total: s.count || 0,
        totalValue: s.totalValue || 0,
        totalBG: s.totalBG || 0,
        active: s.active || 0,
        completed: s.completed || 0,
        onHold: s.onHold || 0,
      };
    }

    // ─── PAYMENTS ─────────────────────────────────────────────────────────────
    else if (moduleName === "payments") {
      const dateFilter = period !== "all" ? buildDateFilter("createdAt", period, startDate, endDate) : {};
      const query = { ...baseQuery, ...dateFilter };
      breakdownQuery = query;
      if (statusFilter) query.status = statusFilter;
      if (woNoFilter) query.woNo = { $regex: woNoFilter, $options: "i" };
      if (tenderNoFilter) query.tenderNo = { $regex: tenderNoFilter, $options: "i" };
      if (verticalFilter) query.vertical = verticalFilter;
      if (subVerticalFilter) query.subVertical = subVerticalFilter;
      if (refNoFilter) query.requestNo = refMatch(refNoFilter);

      [data, total] = await Promise.all([
        PaymentInfo.find(query)
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        PaymentInfo.countDocuments(query),
      ]);

      const agg = await PaymentInfo.aggregate([
        { $match: query },
        {
          $group: {
            _id: null,
            totalRequested: { $sum: { $ifNull: ["$requestAmount", 0] } },
            totalPaid: { $sum: { $ifNull: ["$paidAmount", 0] } },
            totalBalance: { $sum: { $ifNull: ["$balanceAmount", 0] } },
            count: { $sum: 1 },
            pending: { $sum: { $cond: [{ $eq: ["$status", "Pending"] }, 1, 0] } },
            paid: { $sum: { $cond: [{ $eq: ["$status", "Paid"] }, 1, 0] } },
            approved: { $sum: { $cond: ["$isApproved", 1, 0] } },
            authorized: { $sum: { $cond: ["$isAuthorized", 1, 0] } },
          },
        },
      ]);
      const s = agg[0] || {};
      summary = {
        total: s.count || 0,
        totalRequested: s.totalRequested || 0,
        totalPaid: s.totalPaid || 0,
        totalBalance: s.totalBalance || 0,
        pending: s.pending || 0,
        paid: s.paid || 0,
        approved: s.approved || 0,
        authorized: s.authorized || 0,
      };
    }

    // ─── RECEIVABLES ──────────────────────────────────────────────────────────
    else if (moduleName === "receivables") {
      const dateFilter = period !== "all" ? buildDateFilter("createdAt", period, startDate, endDate) : {};
      const query = { ...baseQuery, ...dateFilter };
      breakdownQuery = query;
      if (statusFilter) query.status = statusFilter;
      if (woNoFilter) query.woNo = { $regex: woNoFilter, $options: "i" };
      if (tenderNoFilter) query.tenderNo = { $regex: tenderNoFilter, $options: "i" };
      if (verticalFilter) query.vertical = verticalFilter;
      if (subVerticalFilter) query.subVertical = subVerticalFilter;
      // Receivables are picked by the WO No / Tender No they belong to
      if (refNoFilter) query.$or = [{ woNo: refMatch(refNoFilter) }, { tenderNo: refMatch(refNoFilter) }];

      [data, total] = await Promise.all([
        ReceivableInfo.find(query)
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        ReceivableInfo.countDocuments(query),
      ]);

      const agg = await ReceivableInfo.aggregate([
        { $match: query },
        {
          $group: {
            _id: null,
            totalReceivable: { $sum: { $ifNull: ["$receivableAmount", 0] } },
            totalReceived: { $sum: { $ifNull: ["$receivedAmount", 0] } },
            totalBalance: { $sum: { $ifNull: ["$balanceReceivableAmount", 0] } },
            count: { $sum: 1 },
            pending: { $sum: { $cond: [{ $eq: ["$status", "Pending"] }, 1, 0] } },
            received: { $sum: { $cond: [{ $eq: ["$status", "Received"] }, 1, 0] } },
            partial: { $sum: { $cond: [{ $eq: ["$status", "Partial"] }, 1, 0] } },
          },
        },
      ]);
      const s = agg[0] || {};
      summary = {
        total: s.count || 0,
        totalReceivable: s.totalReceivable || 0,
        totalReceived: s.totalReceived || 0,
        totalBalance: s.totalBalance || 0,
        pending: s.pending || 0,
        received: s.received || 0,
        partial: s.partial || 0,
      };
    }

    // ─── FUND REQUESTS ────────────────────────────────────────────────────────
    else if (moduleName === "fund-requests") {
      const dateFilter = period !== "all" ? buildDateFilter("createdAt", period, startDate, endDate) : {};
      const query = { ...baseQuery, ...dateFilter };
      breakdownQuery = query;
      if (statusFilter) query.status = statusFilter;
      if (woNoFilter) query.woNo = { $regex: woNoFilter, $options: "i" };
      if (tenderNoFilter) query.tenderNo = { $regex: tenderNoFilter, $options: "i" };
      if (verticalFilter) query.vertical = verticalFilter;
      if (subVerticalFilter) query.subVertical = subVerticalFilter;
      if (refNoFilter) query.frNo = refMatch(refNoFilter);
      const requestedByFilter = (searchParams.get("requestedBy") || "").trim();
      const paymentToFilter = (searchParams.get("paymentTo") || "").trim();
      if (requestedByFilter) query.requestedBy = nameMatch(requestedByFilter);
      if (paymentToFilter) query.paymentTo = nameMatch(paymentToFilter);

      [data, total] = await Promise.all([
        FundRequest.find(query)
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        FundRequest.countDocuments(query),
      ]);

      const agg = await FundRequest.aggregate([
        { $match: query },
        {
          $group: {
            _id: null,
            totalAmount: { $sum: { $ifNull: ["$amount", 0] } },
            count: { $sum: 1 },
            pending: { $sum: { $cond: [{ $eq: ["$status", "Pending"] }, 1, 0] } },
            approved: { $sum: { $cond: ["$isApproved", 1, 0] } },
            authorized: { $sum: { $cond: ["$isAuthorized", 1, 0] } },
          },
        },
      ]);
      const s = agg[0] || {};
      summary = {
        total: s.count || 0,
        totalAmount: s.totalAmount || 0,
        pending: s.pending || 0,
        approved: s.approved || 0,
        authorized: s.authorized || 0,
      };
    }

    // ─── TASKS ────────────────────────────────────────────────────────────────
    else if (moduleName === "tasks") {
      const dateFilter = period !== "all" ? buildDateFilter("createdAt", period, startDate, endDate) : {};
      const query = { ...baseQuery, ...dateFilter };
      breakdownQuery = query;
      if (statusFilter) query.status = statusFilter;
      if (verticalFilter) query.taskVertical = verticalFilter;
      if (refNoFilter) query.taskId = refMatch(refNoFilter);

      [data, total] = await Promise.all([
        Task.find(query)
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        Task.countDocuments(query),
      ]);

      const agg = await Task.aggregate([
        { $match: query },
        {
          $group: {
            _id: null,
            count: { $sum: 1 },
            newTasks: { $sum: { $cond: [{ $eq: ["$status", "New"] }, 1, 0] } },
            assigned: { $sum: { $cond: [{ $eq: ["$status", "Assigned"] }, 1, 0] } },
            inProgress: { $sum: { $cond: [{ $eq: ["$status", "In Progress"] }, 1, 0] } },
            done: { $sum: { $cond: [{ $eq: ["$status", "Done"] }, 1, 0] } },
            suspended: { $sum: { $cond: [{ $eq: ["$status", "Suspended"] }, 1, 0] } },
            rejected: { $sum: { $cond: [{ $eq: ["$status", "Rejected"] }, 1, 0] } },
          },
        },
      ]);
      const s = agg[0] || {};
      summary = {
        total: s.count || 0,
        newTasks: s.newTasks || 0,
        assigned: s.assigned || 0,
        inProgress: s.inProgress || 0,
        done: s.done || 0,
        suspended: s.suspended || 0,
        rejected: s.rejected || 0,
      };
    }

    // ─── EMPLOYEES ────────────────────────────────────────────────────────────
    else if (moduleName === "employees") {
      const query = { ...baseQuery };
      breakdownQuery = query;
      if (statusFilter) query.status = statusFilter;
      if (refNoFilter) query.empId = refMatch(refNoFilter);

      [data, total] = await Promise.all([
        Employee.find(query, { name: 1, empId: 1, photo: 1, designation: 1, status: 1, phone: 1, email: 1, isManager: 1, createdAt: 1 })
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        Employee.countDocuments(query),
      ]);

      const agg = await Employee.aggregate([
        { $match: query },
        {
          $group: {
            _id: null,
            count: { $sum: 1 },
            active: { $sum: { $cond: [{ $eq: ["$status", "Active"] }, 1, 0] } },
            inactive: { $sum: { $cond: [{ $ne: ["$status", "Active"] }, 1, 0] } },
            managers: { $sum: { $cond: ["$isManager", 1, 0] } },
          },
        },
      ]);
      const s = agg[0] || {};
      summary = {
        total: s.count || 0,
        active: s.active || 0,
        inactive: s.inactive || 0,
        managers: s.managers || 0,
      };
    }

    // Attach employee photos next to the stored name strings so the Reports table can show
    // avatars. Purely additive: adds `<field>Photo` / `<field>IsPerson` properties only.
    // (Employees rows already carry their own `photo` field.)
    const PERSON_FIELDS_BY_MODULE = {
      payments: ["paymentTo", "requestedBy"],
      "fund-requests": ["paymentTo", "requestedBy"],
    };
    const personFields = PERSON_FIELDS_BY_MODULE[moduleName];
    if (personFields && data.length) {
      const photoMap = await buildPersonPhotoMap(orgId);
      data = attachPersonPhotosToList(data, photoMap, personFields);
    }

    const { breakdown, breakdownMeta } = await buildBreakdown(moduleName, breakdownQuery);

    return NextResponse.json({
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
      summary,
      breakdown,
      breakdownMeta,
      module: moduleName,
      period,
    });
  } catch (err) {
    console.error("Reports API error:", err);
    return NextResponse.json({ message: "Something went wrong!" }, { status: 500 });
  }
}