"use client";

import PageBack from "@/app/_components/PageBack";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import {
  FileText,
  Briefcase,
  IndianRupee,
  ReceiptText,
  ListChecks,
  Users,
  BarChart3,
  CalendarDays,
  FileBarChart2,
  // Search, // [COMMENTED OUT - only used by the Search button, which is disabled; reports now load automatically]
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import DataTable, { ColumnDef } from "@/app/_components/DataTable";
import SearchableSelect from "@/app/_components/SearchableSelect";
import { PersonAvatar } from "@/app/_components/PersonAvatar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import AmountSummaryDialog, { AmountRef, AmountRefType } from "./_components/AmountSummaryDialog";

// ─── Types ────────────────────────────────────────────────────────────────────

type Period = "weekly" | "monthly" | "yearly" | "custom" | "all";

type ModuleKey =
  | "tenders"
  | "work-orders"
  | "payments"
  | "receivables"
  | "fund-requests"
  | "tasks"
  | "employees";

interface ModuleConfig {
  key: ModuleKey;
  label: string;
  icon: React.ElementType;
  statusOptions: string[];
  hasWoFilter: boolean;
  hasTenderFilter: boolean;
  hasPeriodFilter: boolean;
}

// One entry of the searchable reference dropdown (Tender No, WO No, Request No ...)
interface RefOption {
  value: string;
  label: string;
}

interface SummaryCard {
  label: string;
  value: string | number;
  highlight?: boolean;
}

// ─── Module configurations ────────────────────────────────────────────────────

const MODULES: ModuleConfig[] = [
  {
    key: "tenders",
    label: "Tenders",
    icon: FileText,
    statusOptions: ["Draft", "Won", "Lost", "Disqualified", "Cancelled", "Waiting for Bid to Open"],
    hasWoFilter: false,
    hasTenderFilter: false,
    hasPeriodFilter: true,
  },
  {
    key: "work-orders",
    label: "Work Orders",
    icon: Briefcase,
    statusOptions: ["Active", "Completed", "On Hold", "Cancelled"],
    hasWoFilter: false,
    hasTenderFilter: true,
    hasPeriodFilter: true,
  },
  {
    key: "payments",
    label: "Payments",
    icon: IndianRupee,
    statusOptions: ["Pending", "Paid", "Partial", "Cancelled"],
    hasWoFilter: true,
    hasTenderFilter: true,
    hasPeriodFilter: true,
  },
  {
    key: "receivables",
    label: "Receivables",
    icon: ReceiptText,
    statusOptions: ["Pending", "Received", "Partial", "Overdue"],
    hasWoFilter: true,
    hasTenderFilter: true,
    hasPeriodFilter: true,
  },
  {
    key: "fund-requests",
    label: "Fund Requests",
    icon: FileBarChart2,
    statusOptions: ["Pending", "Approved", "Authorized", "Rejected"],
    hasWoFilter: true,
    hasTenderFilter: true,
    hasPeriodFilter: true,
  },
  {
    key: "tasks",
    label: "Tasks",
    icon: ListChecks,
    statusOptions: ["New", "Assigned", "In Progress", "Done", "Suspended", "Rejected"],
    hasWoFilter: false,
    hasTenderFilter: false,
    hasPeriodFilter: true,
  },
  {
    key: "employees",
    label: "Employees",
    icon: Users,
    statusOptions: ["Active", "Inactive"],
    hasWoFilter: false,
    hasTenderFilter: false,
    hasPeriodFilter: false,
  },
];

// Same height / look as the other filter fields; long names are cut with "..."
const PERSON_SELECT_CLASS =
  "min-w-0 [&_button]:relative [&_button]:block [&_button]:h-10 [&_button]:w-full [&_button]:overflow-hidden [&_button]:text-ellipsis [&_button]:whitespace-nowrap [&_button]:rounded-lg [&_button]:border-slate-300 [&_button]:bg-white [&_button]:py-0 [&_button]:pl-3 [&_button]:pr-9 [&_button]:text-left [&_button]:text-sm [&_button]:font-medium [&_button]:text-slate-800 [&_button]:shadow-sm [&_button_svg]:absolute [&_button_svg]:right-3 [&_button_svg]:top-1/2 [&_button_svg]:-translate-y-1/2";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmt(n: number) {
  return `₹${Number(n || 0).toLocaleString("en-IN")}`;
}

function fmtDate(d?: string | null) {
  if (!d) return "-";
  return new Date(d).toLocaleDateString("en-IN");
}

// Clickable reference number (opens the amount summary popup)
// Avatar + name for the Reports tables. Unlike the shared PersonName it never truncates:
// long names wrap inside their own cell so they cannot spill over the neighbouring column.
// With no avatar (e.g. a Client in "Payment To") it renders plain wrapping text, as before.
function ReportPerson({
  name,
  photo,
  showAvatar = true,
}: {
  name?: string | null;
  photo?: string | null;
  showAvatar?: boolean;
}) {
  if (!name) return <>-</>;
  if (!showAvatar) return <span className="break-words">{name}</span>;
  return (
    <div className="flex min-w-0 items-start gap-2">
      <PersonAvatar name={name} photo={photo} size="sm" />
      <span className="min-w-0 whitespace-normal break-words">{name}</span>
    </div>
  );
}

function refLink(
  type: AmountRefType,
  onOpen: (t: AmountRef) => void,
  value?: string | null,
  refOverride?: string,
  fallback = "-",
) {
  if (!value) return fallback;
  return (
    <button
      type="button"
      onClick={() => onOpen({ type, ref: refOverride || String(value) })}
      className="max-w-full whitespace-normal break-words text-cyan-700 font-medium underline-offset-2 hover:underline hover:text-cyan-900 text-left"
      title="View amount details"
    >
      {value}
    </button>
  );
}

function getSummaryCards(module: ModuleKey, summary: Record<string, number>): SummaryCard[] {
  switch (module) {
    case "tenders":
      return [
        { label: "Total Tenders", value: summary.total ?? 0, highlight: true },
        { label: "Total Value", value: fmt(summary.totalValue), highlight: true },
        { label: "Won", value: summary.won ?? 0 },
        { label: "Lost", value: summary.lost ?? 0 },
        { label: "Disqualified", value: summary.disqualified ?? 0 },
        { label: "Cancelled", value: summary.cancelled ?? 0 },
        { label: "Draft", value: summary.draft ?? 0 },
        { label: "Total EMD", value: fmt(summary.totalEMD) },
        { label: "Total BG", value: fmt(summary.totalBG) },
      ];
    case "work-orders":
      return [
        { label: "Total Work Orders", value: summary.total ?? 0, highlight: true },
        { label: "Total Value", value: fmt(summary.totalValue), highlight: true },
        { label: "Active", value: summary.active ?? 0 },
        { label: "Completed", value: summary.completed ?? 0 },
        { label: "On Hold", value: summary.onHold ?? 0 },
        { label: "Total BG", value: fmt(summary.totalBG) },
      ];
    case "payments":
      return [
        { label: "Total Records", value: summary.total ?? 0, highlight: true },
        { label: "Total Requested", value: fmt(summary.totalRequested), highlight: true },
        { label: "Total Paid", value: fmt(summary.totalPaid), highlight: true },
        { label: "Balance", value: fmt(summary.totalBalance) },
        { label: "Pending", value: summary.pending ?? 0 },
        { label: "Paid", value: summary.paid ?? 0 },
        { label: "Approved", value: summary.approved ?? 0 },
        { label: "Authorized", value: summary.authorized ?? 0 },
      ];
    case "receivables":
      return [
        { label: "Total Records", value: summary.total ?? 0, highlight: true },
        { label: "Total Receivable", value: fmt(summary.totalReceivable), highlight: true },
        { label: "Total Received", value: fmt(summary.totalReceived), highlight: true },
        { label: "Balance", value: fmt(summary.totalBalance) },
        { label: "Pending", value: summary.pending ?? 0 },
        { label: "Received", value: summary.received ?? 0 },
        { label: "Partial", value: summary.partial ?? 0 },
      ];
    case "fund-requests":
      return [
        { label: "Total Requests", value: summary.total ?? 0, highlight: true },
        { label: "Total Amount", value: fmt(summary.totalAmount), highlight: true },
        { label: "Pending", value: summary.pending ?? 0 },
        { label: "Approved", value: summary.approved ?? 0 },
        { label: "Authorized", value: summary.authorized ?? 0 },
      ];
    case "tasks":
      return [
        { label: "Total Tasks", value: summary.total ?? 0, highlight: true },
        { label: "New", value: summary.newTasks ?? 0 },
        { label: "Assigned", value: summary.assigned ?? 0 },
        { label: "In Progress", value: summary.inProgress ?? 0 },
        { label: "Done", value: summary.done ?? 0 },
        { label: "Suspended", value: summary.suspended ?? 0 },
        { label: "Rejected", value: summary.rejected ?? 0 },
      ];
    case "employees":
      return [
        { label: "Total Employees", value: summary.total ?? 0, highlight: true },
        { label: "Active", value: summary.active ?? 0 },
        { label: "Inactive", value: summary.inactive ?? 0 },
        { label: "Managers", value: summary.managers ?? 0 },
      ];
    default:
      return [];
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function getColumns(module: ModuleKey, onOpen: (t: AmountRef) => void = () => {}): ColumnDef<any>[] {
  switch (module) {
    case "tenders":
      return [
        { key: "tenderNo", label: "Tender No", render: (v) => refLink("tender", onOpen, v) },
        { key: "description", label: "Description", render: (v) => <span className="truncate block max-w-[200px]">{v || "-"}</span> },
        { key: "vertical", label: "Vertical", render: (v) => v || "-" },
        { key: "subVertical", label: "Sub-Vertical", render: (v) => v || "-" },
        { key: "client", label: "Client", render: (v) => v || "-" },
        { key: "status", label: "Status", render: (v) => v || "-" },
        { key: "position", label: "Position", render: (v) => v || "-" },
        { key: "tenderValue", label: "Tender Value", render: (v) => fmt(v) },
        { key: "emdAmount", label: "EMD", render: (v) => fmt(v) },
        { key: "bgAmount", label: "BG", render: (v) => fmt(v) },
        { key: "tenderDate", label: "Tender Date", render: (v) => fmtDate(v) },
        { key: "tenderSubmissionLastDate", label: "Submission Date", render: (v) => fmtDate(v) },
      ];
    case "work-orders":
      return [
        { key: "woNo", label: "WO No", render: (v) => refLink("work-order", onOpen, v) },
        { key: "woTitle", label: "Title", render: (v) => <span className="truncate block max-w-[200px]">{v || "-"}</span> },
        { key: "vertical", label: "Vertical", render: (v) => v || "-" },
        { key: "subVertical", label: "Sub-Vertical", render: (v) => v || "-" },
        { key: "client", label: "Client", render: (v) => v || "-" },
        { key: "status", label: "Status", render: (v) => v || "-" },
        { key: "woValue", label: "WO Value", render: (v) => fmt(v) },
        { key: "bgAmount", label: "BG Amount", render: (v) => fmt(v) },
        { key: "woDate", label: "WO Date", render: (v) => fmtDate(v) },
        { key: "projectCompletionDate", label: "Completion Date", render: (v) => fmtDate(v) },
        { key: "tenderNo", label: "Tender No", render: (v) => refLink("tender", onOpen, v) },
      ];
    case "payments":
      return [
        { key: "requestNo", label: "Request No", render: (v) => refLink("payment", onOpen, v) },
        { key: "description", label: "Description", render: (v) => <span className="truncate block max-w-[180px]">{v || "-"}</span> },
        { key: "vertical", label: "Vertical", render: (v) => v || "-" },
        { key: "subVertical", label: "Sub-Vertical", render: (v) => v || "-" },
        { key: "paymentTo", label: "Payment To", render: (v, row) => <ReportPerson name={v} photo={row?.paymentToPhoto} showAvatar={!!row?.paymentToIsPerson} /> },
        { key: "requestAmount", label: "Requested", render: (v) => fmt(v) },
        { key: "paidAmount", label: "Paid", render: (v) => fmt(v) },
        { key: "balanceAmount", label: "Balance", render: (v) => fmt(v) },
        { key: "status", label: "Status", render: (v) => v || "-" },
        { key: "requestedBy", label: "Requested By", render: (v, row) => <ReportPerson name={v} photo={row?.requestedByPhoto} /> },
        { key: "dueDate", label: "Due Date", render: (v) => fmtDate(v) },
        { key: "woNo", label: "WO No", render: (v) => refLink("work-order", onOpen, v) },
        { key: "tenderNo", label: "Tender No", render: (v) => refLink("tender", onOpen, v) },
      ];
    case "receivables":
      return [
        { key: "description", label: "Description", render: (v, row) => (
          <button
            type="button"
            onClick={() => onOpen({ type: "receivable", ref: String(row?._id) })}
            className="truncate block max-w-[180px] text-left text-cyan-700 font-medium hover:underline hover:text-cyan-900"
            title="View amount details"
          >
            {v || "-"}
          </button>
        ) },
        { key: "vertical", label: "Vertical", render: (v) => v || "-" },
        { key: "subVertical", label: "Sub-Vertical", render: (v) => v || "-" },
        { key: "paymentFrom", label: "Payment From", render: (v) => v || "-" },
        { key: "receivableAmount", label: "Receivable", render: (v) => fmt(v) },
        { key: "receivedAmount", label: "Received", render: (v) => fmt(v) },
        { key: "balanceReceivableAmount", label: "Balance", render: (v) => fmt(v) },
        { key: "status", label: "Status", render: (v) => v || "-" },
        { key: "dueDate", label: "Due Date", render: (v) => fmtDate(v) },
        { key: "woNo", label: "WO No", render: (v) => refLink("work-order", onOpen, v) },
        { key: "tenderNo", label: "Tender No", render: (v) => refLink("tender", onOpen, v) },
      ];
    case "fund-requests":
      return [
        { key: "frNo", label: "FR No", render: (v) => refLink("fund-request", onOpen, v) },
        { key: "description", label: "Description", render: (v) => <span className="truncate block max-w-[180px]">{v || "-"}</span> },
        { key: "vertical", label: "Vertical", render: (v) => v || "-" },
        { key: "subVertical", label: "Sub-Vertical", render: (v) => v || "-" },
        { key: "paymentTo", label: "Payment To", render: (v, row) => <ReportPerson name={v} photo={row?.paymentToPhoto} showAvatar={!!row?.paymentToIsPerson} /> },
        { key: "amount", label: "Amount", render: (v) => fmt(v) },
        { key: "status", label: "Status", render: (v) => v || "-" },
        { key: "requestedBy", label: "Requested By", render: (v, row) => <ReportPerson name={v} photo={row?.requestedByPhoto} /> },
        { key: "dueDate", label: "Due Date", render: (v) => fmtDate(v) },
        { key: "woNo", label: "WO No", render: (v) => refLink("work-order", onOpen, v) },
        { key: "tenderNo", label: "Tender No", render: (v) => refLink("tender", onOpen, v) },
      ];
    case "tasks":
      return [
        { key: "taskId", label: "Task ID", render: (v) => v || "-" },
        { key: "description", label: "Description", render: (v) => <span className="truncate block max-w-[220px]">{v || "-"}</span> },
        { key: "status", label: "Status", render: (v) => v || "-" },
        { key: "taskSource", label: "Source", render: (v) => v || "-" },
        { key: "taskVertical", label: "Vertical", render: (v) => v || "-" },
        { key: "taskType", label: "Task Type", render: (v) => v || "-" },
        { key: "createdAt", label: "Created", render: (v) => fmtDate(v) },
        { key: "endDate", label: "End Date", render: (v) => fmtDate(v) },
      ];
    case "employees":
      return [
        { key: "empId", label: "Emp ID", render: (v) => v || "-" },
        { key: "name", label: "Name", render: (v, row) => <ReportPerson name={v} photo={row?.photo} /> },
        { key: "designation", label: "Designation", render: (v) => v || "-" },
        { key: "status", label: "Status", render: (v) => v || "-" },
        { key: "phone", label: "Phone", render: (v) => v || "-" },
        { key: "email", label: "Email", render: (v) => v || "-" },
        { key: "isManager", label: "Is Manager", render: (v) => (v ? "Yes" : "No") },
        { key: "createdAt", label: "Joined", render: (v) => fmtDate(v) },
      ];
    default:
      return [];
  }
}

// ─── CSV Export ───────────────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function exportToCSV(module: ModuleKey, data: any[]) {
  const cols = getColumns(module);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const toStr = (v: any): string => {
    if (v === null || v === undefined) return "";
    if (typeof v === "string" || typeof v === "number" || typeof v === "boolean")
      return String(v);
    if (v?.props?.children !== undefined) return toStr(v.props.children);
    if (v?.props?.name !== undefined) return toStr(v.props.name);
    return "";
  };
  const headers = cols.map((c) => `"${c.label}"`).join(",");
  const rows = data.map((row) =>
    cols.map((col) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const raw = col.render ? col.render((row as any)[col.key], row, 0) : (row as any)[col.key];
      return `"${toStr(raw).replace(/"/g, '""')}"`;
    }).join(",")
  );
  const csv = [headers, ...rows].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${module}-report-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// ─── Pie chart (every module) ─────────────────────────────────────────────────

// One slice group returned by the API: { name, count, <metric key>: number }
interface BreakdownRow {
  name: string;
  count: number;
  [metric: string]: string | number;
}

interface BreakdownMetric {
  key: string;
  label: string;
  currency: boolean;
}

interface BreakdownMeta {
  title: string;
  metrics: BreakdownMetric[];
}

const PIE_COLORS = [
  "#0e7490", "#f59e0b", "#10b981", "#6366f1", "#ef4444",
  "#8b5cf6", "#14b8a6", "#f97316", "#ec4899", "#64748b",
];

function BreakdownPieCard({
  data,
  meta,
  metricKey,
  onMetricChange,
}: {
  data: BreakdownRow[];
  meta: BreakdownMeta;
  metricKey: string;
  onMetricChange: (key: string) => void;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const [open, setOpen] = useState(false);

  const metric = meta.metrics.find((m) => m.key === metricKey) ?? meta.metrics[0];
  const fmtValue = (n: number) => (metric.currency ? fmt(n) : Number(n || 0).toLocaleString("en-IN"));

  const slices = data
    .map((d) => ({ ...d, value: Number(d[metric.key]) || 0 }))
    .filter((d) => d.value > 0)
    .sort((a, b) => b.value - a.value);
  const total = slices.reduce((sum, sl) => sum + sl.value, 0);

  // Build the SVG path of every slice (clockwise from 12 o'clock).
  const CX = 60, CY = 60, R = 56;
  let angle = -Math.PI / 2;
  const shapes = slices.map((sl, i) => {
    const fraction = total ? sl.value / total : 0;
    const start = angle;
    const end = angle + fraction * Math.PI * 2;
    angle = end;
    const x1 = CX + R * Math.cos(start);
    const y1 = CY + R * Math.sin(start);
    const x2 = CX + R * Math.cos(end);
    const y2 = CY + R * Math.sin(end);
    const path =
      fraction >= 0.9999
        ? null // a single slice is a full circle
        : `M ${CX} ${CY} L ${x1} ${y1} A ${R} ${R} 0 ${fraction > 0.5 ? 1 : 0} 1 ${x2} ${y2} Z`;
    return { ...sl, fraction, path, color: PIE_COLORS[i % PIE_COLORS.length] };
  });

  // Metric toggle - only when the pie can be sized by more than one value
  const toggle = meta.metrics.length > 1 && (
    <div
      className="inline-flex shrink-0 overflow-hidden rounded-md border border-slate-200 text-[10px] font-medium"
      onClick={(e) => e.stopPropagation()}
    >
      {meta.metrics.map((m) => (
        <button
          key={m.key}
          type="button"
          onClick={() => onMetricChange(m.key)}
          className={`px-2 py-0.5 transition ${
            metric.key === m.key ? "bg-cyan-800 text-white" : "bg-white text-slate-600 hover:bg-slate-50"
          }`}
        >
          {m.label}
        </button>
      ))}
    </div>
  );

  const pieSvg = (className: string) => (
    <svg viewBox="0 0 120 120" className={className} role="img" aria-label={meta.title}>
      {shapes.map((sl, i) => {
        const common = {
          fill: sl.color,
          stroke: "#fff",
          strokeWidth: 1,
          opacity: hovered === null || hovered === i ? 1 : 0.45,
          onMouseEnter: () => setHovered(i),
          onMouseLeave: () => setHovered(null),
          style: { cursor: "pointer", transition: "opacity 120ms" } as React.CSSProperties,
        };
        const tip = <title>{`${sl.name}: ${fmtValue(sl.value)} (${(sl.fraction * 100).toFixed(1)}%)`}</title>;
        return sl.path ? (
          <path key={sl.name} {...common} d={sl.path}>{tip}</path>
        ) : (
          <circle key={sl.name} {...common} cx={CX} cy={CY} r={R}>{tip}</circle>
        );
      })}
    </svg>
  );

  return (
    <>
      {/* ── Small card: click (or Enter / Space) to open the big pop-up ── */}
      <div
        role={shapes.length ? "button" : undefined}
        tabIndex={shapes.length ? 0 : undefined}
        title={shapes.length ? "Click to enlarge" : undefined}
        onClick={() => shapes.length && setOpen(true)}
        onKeyDown={(e) => {
          if (shapes.length && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className={`rounded-lg border border-slate-200 bg-white p-2 shadow-sm transition ${
          shapes.length ? "cursor-pointer hover:border-cyan-300 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500" : ""
        }`}
      >
        <div className="mb-1 flex items-center justify-between gap-2">
          <p className="min-w-0 truncate text-[11px] font-semibold text-slate-600">{meta.title}</p>
          {toggle}
        </div>

        {shapes.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-400">No data for the selected filters</p>
        ) : (
          <div className="flex items-center gap-3">
            {pieSvg("h-28 w-28 shrink-0")}
            <ul className="max-h-28 min-w-0 flex-1 space-y-0.5 overflow-y-auto pr-1 text-[11px]">
              {shapes.map((sl, i) => (
                <li
                  key={sl.name}
                  onMouseEnter={() => setHovered(i)}
                  onMouseLeave={() => setHovered(null)}
                  className={`flex items-center gap-1.5 rounded px-1 py-0.5 ${hovered === i ? "bg-slate-100" : ""}`}
                  title={`${sl.name} · ${sl.count} record${sl.count === 1 ? "" : "s"}`}
                >
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: sl.color }} />
                  <span className="min-w-0 flex-1 truncate text-slate-700">{sl.name}</span>
                  <span className="shrink-0 text-slate-400">{(sl.fraction * 100).toFixed(1)}%</span>
                  <span className="shrink-0 font-semibold text-slate-800">{fmtValue(sl.value)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* ── Big pop-up version ── */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92vh] w-[95vw] overflow-y-auto sm:max-w-4xl">
          <DialogHeader>
            <div className="flex flex-wrap items-center justify-between gap-3 pr-8">
              <DialogTitle className="text-lg">{meta.title}</DialogTitle>
              {toggle}
            </div>
            <DialogDescription>
              {metric.label} total: <span className="font-semibold text-slate-800">{fmtValue(total)}</span>
              {" · "}
              {shapes.length} {shapes.length === 1 ? "group" : "groups"}
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col items-center gap-6 md:flex-row md:items-start">
            {pieSvg("h-64 w-64 shrink-0 sm:h-80 sm:w-80")}

            <div className="min-w-0 w-full flex-1 overflow-hidden rounded-lg border border-slate-200">
              <div className="grid grid-cols-[minmax(0,1fr)_auto_auto_auto] gap-x-4 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600">
                <span>Name</span>
                <span className="text-right">Records</span>
                <span className="text-right">Share</span>
                <span className="text-right">{metric.label}</span>
              </div>
              <ul className="max-h-[50vh] divide-y divide-slate-100 overflow-y-auto">
                {shapes.map((sl, i) => (
                  <li
                    key={sl.name}
                    onMouseEnter={() => setHovered(i)}
                    onMouseLeave={() => setHovered(null)}
                    className={`grid grid-cols-[minmax(0,1fr)_auto_auto_auto] items-center gap-x-4 px-3 py-2 text-sm ${
                      hovered === i ? "bg-slate-100" : ""
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: sl.color }} />
                      <span className="truncate text-slate-800" title={sl.name}>{sl.name}</span>
                    </span>
                    <span className="text-right text-slate-500">{sl.count}</span>
                    <span className="text-right text-slate-500">{(sl.fraction * 100).toFixed(1)}%</span>
                    <span className="text-right font-semibold text-slate-900">{fmtValue(sl.value)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function ReportsPage() {
  const { data: session } = useSession();
  const orgId = session?.user?.orgId;

  const [selectedModule, setSelectedModule] = useState<ModuleKey | "">("");
  const [activeModule, setActiveModule] = useState<ModuleKey | null>(null);
  const [period, setPeriod] = useState<Period>("weekly");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [vertical, setVertical] = useState("");
  const [subVertical, setSubVertical] = useState("");
  const [verticalsList, setVerticalsList] = useState<string[]>([]);
  const [subVerticalsList, setSubVerticalsList] = useState<string[]>([]);

  const [appliedPeriod, setAppliedPeriod] = useState<Period>("weekly");
  const [appliedStartDate, setAppliedStartDate] = useState("");
  const [appliedEndDate, setAppliedEndDate] = useState("");
  const [appliedVertical, setAppliedVertical] = useState("");
  const [appliedSubVertical, setAppliedSubVertical] = useState("");
  const [hasSearched, setHasSearched] = useState(false);
  const [searchTrigger, setSearchTrigger] = useState(0);

  const [statusFilter, setStatusFilter] = useState("");
  const [woNoFilter, setWoNoFilter] = useState("");
  const [tenderNoFilter, setTenderNoFilter] = useState("");

  // Searchable reference dropdown (shown once a module is selected)
  const [refLabel, setRefLabel] = useState("");
  const [refOptions, setRefOptions] = useState<RefOption[]>([]);
  const [refLoading, setRefLoading] = useState(false);
  const [refNo, setRefNo] = useState(""); // selected, applied on Search
  const [appliedRefNo, setAppliedRefNo] = useState("");

  // Fund Requests only: searchable "Requested By" and "Payment To" dropdowns
  const [requestedByOptions, setRequestedByOptions] = useState<string[]>([]);
  const [paymentToOptions, setPaymentToOptions] = useState<string[]>([]);
  const [requestedBy, setRequestedBy] = useState("");
  const [paymentTo, setPaymentTo] = useState("");
  const [appliedRequestedBy, setAppliedRequestedBy] = useState("");
  const [appliedPaymentTo, setAppliedPaymentTo] = useState("");

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [data, setData] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [summary, setSummary] = useState<Record<string, number>>({});
  const [breakdown, setBreakdown] = useState<BreakdownRow[]>([]);
  const [breakdownMeta, setBreakdownMeta] = useState<BreakdownMeta | null>(null);
  const [pieMetric, setPieMetric] = useState(""); // empty = the module's first metric

  const [amountTarget, setAmountTarget] = useState<AmountRef | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const activeConfig = activeModule ? MODULES.find((m) => m.key === activeModule) : null;

  // ── Fetch Master Verticals ──────────────────────────────────────────────────
  useEffect(() => {
    if (!orgId) return;
    const fetchVerticals = async () => {
      try {
        const res = await fetch(`/api/system-list?listName=VERTICAL&orgId=${orgId}`);
        if (!res.ok) return;
        const json = await res.json();
        const items = Array.isArray(json?.data)
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          ? json.data.map((item: any) => item?.listItem || item).filter(Boolean)
          : [];
        setVerticalsList(items);
      } catch (err) {
        console.error("Failed to load verticals", err);
      }
    };
    fetchVerticals();
  }, [orgId]);

  // ── Fetch Sub-Verticals on Vertical change ───────────────────────────────────
  useEffect(() => {
    if (!orgId || !vertical) {
      setSubVerticalsList([]);
      setSubVertical("");
      return;
    }
    const fetchSubVerticals = async () => {
      try {
        const res = await fetch(`/api/system-list?listName=${encodeURIComponent(vertical)}&orgId=${orgId}`);
        if (!res.ok) return;
        const json = await res.json();
        const items = Array.isArray(json?.data)
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          ? json.data.map((item: any) => item?.listItem || item).filter(Boolean)
          : [];
        setSubVerticalsList(items);
      } catch (err) {
        console.error("Failed to load sub-verticals", err);
      }
    };
    fetchSubVerticals();
  }, [orgId, vertical]);

  // ── Fetch the reference list (Tender No / WO No / ...) for the selected module ──
  useEffect(() => {
    setRefNo("");
    setRefOptions([]);
    setRefLabel("");
    setRequestedByOptions([]);
    setPaymentToOptions([]);
    if (!orgId || !selectedModule) return;
    const ctrl = new AbortController();
    setRefLoading(true);
    (async () => {
      try {
        const res = await fetch(`/api/reports/references?module=${encodeURIComponent(selectedModule)}`, {
          signal: ctrl.signal,
        });
        if (!res.ok) return;
        const json = await res.json();
        setRefLabel(json?.label || "");
        setRefOptions(Array.isArray(json?.options) ? json.options : []);
        setRequestedByOptions(Array.isArray(json?.requestedByOptions) ? json.requestedByOptions : []);
        setPaymentToOptions(Array.isArray(json?.paymentToOptions) ? json.paymentToOptions : []);
      } catch (err) {
        if ((err as Error)?.name !== "AbortError") console.error("Failed to load reference list", err);
      } finally {
        if (!ctrl.signal.aborted) setRefLoading(false);
      }
    })();
    return () => ctrl.abort();
  }, [orgId, selectedModule]);

  // ── Re-read the name lists so newly added employees / clients / vendors show up ──
  // Runs when a name dropdown is clicked and when the user comes back to this tab.
  const refreshNameOptions = useCallback(async () => {
    if (!orgId || selectedModule !== "fund-requests") return;
    try {
      const res = await fetch("/api/reports/references?module=fund-requests", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      if (Array.isArray(json?.requestedByOptions)) setRequestedByOptions(json.requestedByOptions);
      if (Array.isArray(json?.paymentToOptions)) setPaymentToOptions(json.paymentToOptions);
    } catch (err) {
      console.error("Failed to refresh name lists", err);
    }
  }, [orgId, selectedModule]);

  useEffect(() => {
    window.addEventListener("focus", refreshNameOptions);
    return () => window.removeEventListener("focus", refreshNameOptions);
  }, [refreshNameOptions]);

  const fetchReport = useCallback(async () => {
    if (!orgId || !hasSearched || !activeModule) return;
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    setLoading(true);
    try {
      const params = new URLSearchParams({
        module: activeModule,
        period: appliedPeriod,
        page: String(page),
        limit: String(limit),
      });
      if (appliedPeriod === "custom") {
        if (appliedStartDate) params.set("startDate", appliedStartDate);
        if (appliedEndDate) params.set("endDate", appliedEndDate);
      }
      if (appliedVertical) params.set("vertical", appliedVertical);
      if (appliedSubVertical) params.set("subVertical", appliedSubVertical);
      if (statusFilter) params.set("status", statusFilter);
      if (woNoFilter) params.set("woNo", woNoFilter);
      if (tenderNoFilter) params.set("tenderNo", tenderNoFilter);
      if (appliedRefNo) params.set("refNo", appliedRefNo);
      if (activeModule === "fund-requests") {
        if (appliedRequestedBy) params.set("requestedBy", appliedRequestedBy);
        if (appliedPaymentTo) params.set("paymentTo", appliedPaymentTo);
      }

      const res = await fetch(`/api/reports?${params.toString()}`, {
        signal: ctrl.signal,
      });
      if (!res.ok) throw new Error("Failed");
      const json = await res.json();
      setData(json.data || []);
      setTotal(json.total || 0);
      setTotalPages(json.totalPages || 1);
      setSummary(json.summary || {});
      setBreakdown(Array.isArray(json.breakdown) ? json.breakdown : []);
      setBreakdownMeta(json.breakdownMeta || null);
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") {
        setData([]);
        setSummary({});
        setBreakdown([]);
        setBreakdownMeta(null);
      }
    } finally {
      setLoading(false);
    }
  }, [
    orgId,
    hasSearched,
    activeModule,
    appliedPeriod,
    appliedStartDate,
    appliedEndDate,
    appliedVertical,
    appliedSubVertical,
    page,
    limit,
    statusFilter,
    woNoFilter,
    tenderNoFilter,
    appliedRefNo,
    appliedRequestedBy,
    appliedPaymentTo,
  ]);

  useEffect(() => {
    if (hasSearched && activeModule) {
      fetchReport();
    }
  }, [fetchReport, hasSearched, activeModule, searchTrigger]);

  const handleModuleSelectChange = (newMod: ModuleKey | "") => {
    setSelectedModule(newMod);
    setActiveModule(null);
    setPeriod("weekly");
    setStartDate("");
    setEndDate("");
    setVertical("");
    setSubVertical("");
    setAppliedPeriod("weekly");
    setAppliedStartDate("");
    setAppliedEndDate("");
    setAppliedVertical("");
    setAppliedSubVertical("");
    setStatusFilter("");
    setWoNoFilter("");
    setTenderNoFilter("");
    setRefNo("");
    setAppliedRefNo("");
    setRequestedBy("");
    setPaymentTo("");
    setAppliedRequestedBy("");
    setAppliedPaymentTo("");
    setSearch("");
    setPage(1);
    setData([]);
    setSummary({});
    setBreakdown([]);
    setBreakdownMeta(null);
    setPieMetric("");
    setTotal(0);
    setTotalPages(1);
    setHasSearched(false);
  };

  const handleSearch = () => {
    if (!selectedModule) return;
    setActiveModule(selectedModule as ModuleKey);
    // A specific record was picked: show its report regardless of the period
    setAppliedPeriod(refNo ? "all" : period);
    setAppliedStartDate(startDate);
    setAppliedEndDate(endDate);
    setAppliedVertical(vertical);
    setAppliedSubVertical(subVertical);
    setAppliedRefNo(refNo);
    setAppliedRequestedBy(requestedBy);
    setAppliedPaymentTo(paymentTo);
    setPage(1);
    setSearch("");
    setStatusFilter("");
    setWoNoFilter("");
    setTenderNoFilter("");
    setHasSearched(true);
    setSearchTrigger((prev) => prev + 1);
  };

  // ── Auto-apply: the report loads/refreshes by itself whenever a filter changes ──
  // (replaces the Search button). A custom period waits until both dates are chosen,
  // unless a specific record (reference no.) is picked, which ignores the period anyway.
  useEffect(() => {
    if (!orgId || !selectedModule) return;
    if (!refNo && period === "custom" && (!startDate || !endDate)) return;
    handleSearch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId, selectedModule, period, startDate, endDate, vertical, subVertical, refNo, requestedBy, paymentTo]);

  const summaryCards = activeModule ? getSummaryCards(activeModule, summary) : [];

  // Page heading: "Reports" until a module is picked, then "<Module> Reports".
  const selectedModuleLabel = selectedModule ? MODULES.find((m) => m.key === selectedModule)?.label : "";
  const headerTitle = selectedModuleLabel ? `${selectedModuleLabel} Reports` : "Reports";
  const columns = activeModule ? getColumns(activeModule, setAmountTarget) : [];

  // Searchable dropdown works on labels; map them back to the real value
  const ALL_REFS_LABEL = "-- All --";
  const refLabelToValue = new Map(refOptions.map((o) => [o.label, o.value]));
  const refValueToLabel = new Map(refOptions.map((o) => [o.value, o.label]));
  const refDropdownOptions = [ALL_REFS_LABEL, ...refOptions.map((o) => o.label)];

  // ── filterSlot: status & extra filters rendered inside DataTable toolbar ──
  const filterSlot = (
    <div className="flex flex-wrap items-center gap-2">
      {/* Status filter */}
      {activeConfig && activeConfig.statusOptions.length > 0 && (
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="h-9 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700 focus:border-cyan-400 focus:outline-none focus:ring-1 focus:ring-cyan-400"
          aria-label="Filter by status"
        >
          <option value="">All Statuses</option>
          {activeConfig.statusOptions.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      )}

      {/* WO No filter */}
      {activeConfig && activeConfig.hasWoFilter && (
        <Input
          placeholder="WO No..."
          value={woNoFilter}
          onChange={(e) => {
            setWoNoFilter(e.target.value);
            setPage(1);
          }}
          className="h-9 w-28 text-xs"
        />
      )}

      {/* Tender No filter */}
      {activeConfig && activeConfig.hasTenderFilter && (
        <Input
          placeholder="Tender No..."
          value={tenderNoFilter}
          onChange={(e) => {
            setTenderNoFilter(e.target.value);
            setPage(1);
          }}
          className="h-9 w-28 text-xs"
        />
      )}

      {/* Export CSV */}
      <Button
        variant="outline"
        size="sm"
        className="h-9 text-xs border-green-600 text-green-700 hover:bg-green-50"
        disabled={data.length === 0}
        onClick={() => activeModule && exportToCSV(activeModule, data)}
      >
        Export CSV
      </Button>
    </div>
  );

  return (
    <section className="min-w-0 max-w-full space-y-4 p-2 sm:p-3 lg:p-4">
      {/* ── Page Title (matches app theme gradient) ── */}
      <h1 className="sticky top-0 z-30 flex items-center justify-center gap-2 rounded-md bg-gradient-to-r from-cyan-300 to-cyan-900 px-14 py-2 text-center text-lg font-semibold text-white shadow-md sm:px-20">
        <BarChart3 className="h-5 w-5" />
        {headerTitle}
        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-base font-medium">
          <PageBack />
        </span>
      </h1>

      {/* ── Report Filter Bar ── */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-end gap-3 sm:gap-4">
          {/* Module Select Dropdown */}
          <div className="flex flex-col gap-1.5 min-w-[200px]">
            <Label className="text-xs font-semibold text-slate-700">Select Module</Label>
            <select
              value={selectedModule}
              onChange={(e) => handleModuleSelectChange(e.target.value as ModuleKey | "")}
              className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 shadow-sm transition focus:border-cyan-600 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
            >
              <option value="">-- Select Module --</option>
              {MODULES.map((mod) => (
                <option key={mod.key} value={mod.key}>
                  {mod.label}
                </option>
              ))}
            </select>
          </div>

          {/* Period Select Dropdown (displays after module is selected) */}
          {selectedModule && (
            <div className="flex flex-col gap-1.5 min-w-[170px]">
              <Label className="text-xs font-semibold text-slate-700">Select Period</Label>
              <select
                value={period}
                onChange={(e) => setPeriod(e.target.value as Period)}
                className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 shadow-sm transition focus:border-cyan-600 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
              >
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
                <option value="custom">Custom Date</option>
              </select>
            </div>
          )}

          {/* Searchable reference dropdown (Tender No / WO No / Request No / FR No ...) */}
          {selectedModule && (
            <div className="flex flex-col gap-1.5 w-[240px]">
              <Label className="flex items-baseline gap-1.5 whitespace-nowrap text-xs font-semibold text-slate-700">
                {refLabel || "Reference No"}
                {refNo && <span className="text-[11px] font-normal text-slate-500">(period ignored)</span>}
              </Label>
              {/* Match the height / look of the other filter fields so the row stays aligned */}
              {/* Long values are cut with "..." (full value on hover) instead of spilling over the next field */}
              <div
                title={refNo ? refValueToLabel.get(refNo) || refNo : undefined}
                className="min-w-0 [&_button]:relative [&_button]:block [&_button]:h-10 [&_button]:w-full [&_button]:overflow-hidden [&_button]:text-ellipsis [&_button]:whitespace-nowrap [&_button]:rounded-lg [&_button]:border-slate-300 [&_button]:bg-white [&_button]:py-0 [&_button]:pl-3 [&_button]:pr-9 [&_button]:text-left [&_button]:text-sm [&_button]:font-medium [&_button]:text-slate-800 [&_button]:shadow-sm [&_button_svg]:absolute [&_button_svg]:right-3 [&_button_svg]:top-1/2 [&_button_svg]:-translate-y-1/2"
              >
                <SearchableSelect
                  options={refDropdownOptions}
                  value={refNo ? refValueToLabel.get(refNo) || refNo : ""}
                  placeholder={refLoading ? "Loading..." : `Select ${refLabel || "Reference No"}...`}
                  disabled={refLoading}
                  onChange={(label) => setRefNo(label === ALL_REFS_LABEL ? "" : refLabelToValue.get(label) || "")}
                />
              </div>
            </div>
          )}

          {/* Requested By / Payment To (Fund Requests only) */}
          {selectedModule === "fund-requests" && (
            <>
              <div className="flex flex-col gap-1.5 w-[220px]">
                <Label className="text-xs font-semibold text-slate-700">Requested By</Label>
                <div title={requestedBy || undefined} className={PERSON_SELECT_CLASS} onClick={refreshNameOptions}>
                  <SearchableSelect
                    options={requestedByOptions}
                    value={requestedBy}
                    allLabel="-- All --"
                    placeholder={refLoading ? "Loading..." : "Select Requested By..."}
                    disabled={refLoading}
                    onChange={setRequestedBy}
                  />
                </div>
              </div>
              <div className="flex flex-col gap-1.5 w-[220px]">
                <Label className="text-xs font-semibold text-slate-700">Payment To</Label>
                <div title={paymentTo || undefined} className={PERSON_SELECT_CLASS} onClick={refreshNameOptions}>
                  <SearchableSelect
                    options={paymentToOptions}
                    value={paymentTo}
                    allLabel="-- All --"
                    placeholder={refLoading ? "Loading..." : "Select Payment To..."}
                    disabled={refLoading}
                    onChange={setPaymentTo}
                  />
                </div>
              </div>
            </>
          )}

          {/* Custom Date Range (displays when custom date is selected) */}
          {selectedModule && period === "custom" && (
            <>
              <div className="flex flex-col gap-1.5">
                <Label className="text-xs font-semibold text-slate-700">From Date</Label>
                <Input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="h-10 w-36 sm:w-40 text-sm border-slate-300 shadow-sm focus-visible:ring-cyan-500"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label className="text-xs font-semibold text-slate-700">To Date</Label>
                <Input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="h-10 w-36 sm:w-40 text-sm border-slate-300 shadow-sm focus-visible:ring-cyan-500"
                />
              </div>
            </>
          )}

          {/* Vertical and Sub Vertical Filters (displayed after selecting module and period) */}
          {selectedModule && (
            <>
              {/* Vertical Dropdown */}
              <div className="flex flex-col gap-1.5 min-w-[160px]">
                <Label className="text-xs font-semibold text-slate-700">Vertical</Label>
                <select
                  value={vertical}
                  onChange={(e) => {
                    setVertical(e.target.value);
                    setSubVertical("");
                  }}
                  className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 shadow-sm transition focus:border-cyan-600 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
                >
                  <option value="">All Verticals</option>
                  {verticalsList.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>

              {/* Sub Vertical Dropdown */}
              <div className="flex flex-col gap-1.5 min-w-[160px]">
                <Label className="text-xs font-semibold text-slate-700">Sub Vertical</Label>
                <select
                  value={subVertical}
                  onChange={(e) => setSubVertical(e.target.value)}
                  disabled={!vertical}
                  className={`h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 shadow-sm transition focus:border-cyan-600 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 ${
                    !vertical ? "bg-slate-100 text-slate-400 cursor-not-allowed" : ""
                  }`}
                >
                  <option value="">{vertical ? "All Sub Verticals" : "Select Vertical First"}</option>
                  {subVerticalsList.map((sv) => (
                    <option key={sv} value={sv}>
                      {sv}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          {/* [COMMENTED OUT - Search button disabled; the report now loads automatically when filters are selected]
                    <Button
            onClick={handleSearch}
            disabled={!selectedModule || (!refNo && period === "custom" && (!startDate || !endDate)) || loading}
            className="h-10 px-5 bg-cyan-900 hover:bg-cyan-800 text-white font-medium shadow-sm transition flex items-center gap-2"
          >
            <Search className="h-4 w-4" />
            <span>{loading ? "Searching..." : "Search"}</span>
          </Button>
          */}
        </div>
      </div>

      {/* ── Report Dashboard (displayed after clicking Search) ── */}
      {!hasSearched ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center shadow-sm">
          <div className="rounded-full bg-cyan-50 p-4 text-cyan-800 mb-3 shadow-inner">
            <FileBarChart2 className="h-10 w-10 text-cyan-700" />
          </div>
          <h3 className="text-base font-semibold text-slate-800">Generate Report Dashboard</h3>
          <p className="mt-1 text-sm text-slate-500 max-w-md">
            Select a module from the dropdown list and the dashboard analytics and report details will load automatically. Narrow them down with the period, vertical or reference filters.
          </p>
        </div>
      ) : (
        <>
          {/* Summary Cards */}
          {/* Compact cards with the pie chart beside them (every module has one) */}
          {(summaryCards.length > 0 || breakdownMeta) && (
            <div
              className={
                breakdownMeta ? "grid items-stretch gap-2 lg:grid-cols-[minmax(0,1fr)_430px]" : ""
              }
            >
              {summaryCards.length > 0 && (
                <div
                  className={`grid content-start gap-1.5 ${
                    breakdownMeta
                      ? "grid-cols-2 sm:grid-cols-3 xl:grid-cols-4"
                      : "grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6"
                  }`}
                >
                  {summaryCards.map((card) => (
                    <div
                      key={card.label}
                      className={`flex flex-col justify-center rounded-lg border px-2.5 py-1.5 shadow-sm ${
                        card.highlight
                          ? "border-cyan-200 bg-gradient-to-br from-cyan-50 to-cyan-100"
                          : "border-slate-100 bg-white"
                      }`}
                    >
                      <p className="truncate text-[11px] font-medium leading-tight text-slate-500">{card.label}</p>
                      <p
                        title={String(card.value)}
                        className={`truncate text-sm font-bold leading-snug ${
                          card.highlight ? "text-cyan-800" : "text-slate-800"
                        }`}
                      >
                        {card.value}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {breakdownMeta && (
                <BreakdownPieCard
                  data={breakdown}
                  meta={breakdownMeta}
                  metricKey={pieMetric}
                  onMetricChange={setPieMetric}
                />
              )}
            </div>
          )}

          {/* Data Table */}
          {activeConfig && (
            <DataTable
              data={data}
              loading={loading}
              columns={columns}
              page={page}
              totalPages={totalPages}
              totalRecords={total}
              onPageChange={setPage}
              limit={limit}
              onLimitChange={setLimit}
              limitOptions={[10, 25, 50, 100]}
              searchValue={search}
              onSearchChange={(v) => {
                setSearch(v);
                setPage(1);
              }}
              searchPlaceholder={`Search ${activeConfig.label.toLowerCase()}...`}
              emptyMessage={`No ${activeConfig.label} found for the selected criteria`}
              filterSlot={filterSlot}
            />
          )}
        </>
      )}

      {/* Amount summary popup (opened by clicking Tender/WO/Request/FR numbers) */}
      <AmountSummaryDialog target={amountTarget} onClose={() => setAmountTarget(null)} />
    </section>
  );
}