// Column definitions for each report module
import { ColumnDef } from "@/app/_components/DataTable";

function fmtDate(d?: string | null) {
  if (!d) return "-";
  return new Date(d).toLocaleDateString("en-IN");
}

function fmt(n: number) {
  return `₹${Number(n || 0).toLocaleString("en-IN")}`;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function getColumns(module: string): ColumnDef<any>[] {
  switch (module) {
    case "tenders":
      return [
        { key: "tenderNo", label: "Tender No" },
        { key: "description", label: "Description", render: (v) => v || "-" },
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
        { key: "woNo", label: "WO No" },
        { key: "woTitle", label: "Title", render: (v) => v || "-" },
        { key: "client", label: "Client", render: (v) => v || "-" },
        { key: "status", label: "Status", render: (v) => v || "-" },
        { key: "woValue", label: "WO Value", render: (v) => fmt(v) },
        { key: "bgAmount", label: "BG Amount", render: (v) => fmt(v) },
        { key: "woDate", label: "WO Date", render: (v) => fmtDate(v) },
        { key: "projectCompletionDate", label: "Completion Date", render: (v) => fmtDate(v) },
        { key: "tenderNo", label: "Tender No", render: (v) => v || "-" },
      ];
    case "payments":
      return [
        { key: "requestNo", label: "Request No", render: (v) => v || "-" },
        { key: "description", label: "Description", render: (v) => v || "-" },
        { key: "paymentTo", label: "Payment To", render: (v) => v || "-" },
        { key: "requestAmount", label: "Requested", render: (v) => fmt(v) },
        { key: "paidAmount", label: "Paid", render: (v) => fmt(v) },
        { key: "balanceAmount", label: "Balance", render: (v) => fmt(v) },
        { key: "status", label: "Status", render: (v) => v || "-" },
        { key: "dueDate", label: "Due Date", render: (v) => fmtDate(v) },
        { key: "woNo", label: "WO No", render: (v) => v || "-" },
        { key: "tenderNo", label: "Tender No", render: (v) => v || "-" },
      ];
    case "receivables":
      return [
        { key: "description", label: "Description", render: (v) => v || "-" },
        { key: "paymentFrom", label: "Payment From", render: (v) => v || "-" },
        { key: "receivableAmount", label: "Receivable", render: (v) => fmt(v) },
        { key: "receivedAmount", label: "Received", render: (v) => fmt(v) },
        { key: "balanceReceivableAmount", label: "Balance", render: (v) => fmt(v) },
        { key: "status", label: "Status", render: (v) => v || "-" },
        { key: "dueDate", label: "Due Date", render: (v) => fmtDate(v) },
        { key: "woNo", label: "WO No", render: (v) => v || "-" },
        { key: "tenderNo", label: "Tender No", render: (v) => v || "-" },
      ];
    case "fund-requests":
      return [
        { key: "frNo", label: "FR No", render: (v) => v || "-" },
        { key: "description", label: "Description", render: (v) => v || "-" },
        { key: "paymentTo", label: "Payment To", render: (v) => v || "-" },
        { key: "amount", label: "Amount", render: (v) => fmt(v) },
        { key: "status", label: "Status", render: (v) => v || "-" },
        { key: "requestedBy", label: "Requested By", render: (v) => v || "-" },
        { key: "dueDate", label: "Due Date", render: (v) => fmtDate(v) },
        { key: "woNo", label: "WO No", render: (v) => v || "-" },
        { key: "tenderNo", label: "Tender No", render: (v) => v || "-" },
      ];
    case "tasks":
      return [
        { key: "taskId", label: "Task ID", render: (v) => v || "-" },
        { key: "description", label: "Description", render: (v) => v || "-" },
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
        { key: "name", label: "Name", render: (v) => v || "-" },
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
