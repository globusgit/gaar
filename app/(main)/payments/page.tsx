"use client";

import { usePersistedState } from "@/lib/usePersistedState";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";

import { Button } from "@/components/ui/button";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";

import DataTable, { ColumnDef } from "@/app/_components/DataTable";
import { RecordHoverPreview } from "@/app/_components/RecordHoverPreview";
import { PersonName } from "@/app/_components/PersonAvatar";
import { BadgeCheck, Check, Loader2, Pencil, X } from "lucide-react";

interface PaymentRow {
  _id: string;
  requestNo: string;
  description: string;
  requestAmount: number;
  dueDate: string;
  priority: string;
  invoiceNo?: string;
  invoiceDate?: string;
  paymentTo?: string;
  paymentToPhoto?: string | null;
  paymentToIsPerson?: boolean;
  status: string;
  isApproved: boolean;
  isAuthorized: boolean;
  requestedBy: string;
  requestedByPhoto?: string | null;
  pendingChequeTransactionId?: string | null;
  paymentType?: string;
  frType?: string;
  woNo?: string;
  woTitle?: string;
  tenderNo?: string;
  tenderDesc?: string;
  paidAmount?: number;
  balanceAmount?: number;
  vertical?: string;
  subVertical?: string;
  approvedBy?: string;
  approvedByPhoto?: string | null;
  approvedDate?: string;
  authorizedBy?: string;
  authorizedByPhoto?: string | null;
  authorizationDate?: string;
  requestedDate?: string;
  paidDate?: string;
  state?: string;
  paymentPriority?: string;
  bankFees?: Array<{ amount?: number; transactionDate?: string; notes?: string }>;
}

export default function PaymentList() {
  const { data: session } = useSession();
  const router = useRouter();

  const [data, setData] = useState<PaymentRow[]>([]);
  const [search, setSearch] = usePersistedState("payments:search", "");
  const [statusFilter, setStatusFilter] = usePersistedState("payments:statusFilter", "");
  const [page, setPage] = usePersistedState("payments:page", 1);
  const [total, setTotal] = useState(0);
  const [limit, setLimit] = usePersistedState("payments:limit", 10);
  const [totalRecords, setTotalRecords] = useState(0);
  const [loading, setLoading] = useState(false);
  const [clearingChequeId, setClearingChequeId] = useState<string | null>(null);

  const [sortField, setSortField] = usePersistedState("payments:sortField", "createdAt");
  const [sortOrder, setSortOrder] = usePersistedState<"asc" | "desc">("payments:sortOrder", "desc");

  const fetchData = async () => {
    try {
      setLoading(true);
      const orgId = session?.user?.orgId;
      if (!orgId) return;

      const statusParam = statusFilter ? `&status=${encodeURIComponent(statusFilter)}` : "";
      const res = await fetch(
        `/api/payment?search=${search}&page=${page}&limit=${limit}&orgId=${orgId}&sortField=${sortField}&sortOrder=${sortOrder}${statusParam}`,
      );

      if (!res.ok) throw new Error("Failed to fetch");

      const json = await res.json();
      setData(json.data || []);
      setTotal(json.total || 0);
      setTotalRecords(json.total || 0);
    } catch (err) {
      console.error(err);
      setData([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const delay = setTimeout(() => {
      if (search.length === 0 || search.length >= 3) {
        fetchData();
      }
    }, 400);

    return () => clearTimeout(delay);
  }, [search, statusFilter, page, limit, sortField, sortOrder]);

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortOrder("asc");
    }
    setPage(1);
  };

  const exportExcel = async () => {
    try {
      const orgId = session?.user?.orgId;
      if (!orgId) return;

      const res = await fetch(
        `/api/payment/export?search=${search}&orgId=${orgId}`,
      );

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);

      const a = document.createElement("a");
      a.href = url;
      a.download = "payments.xlsx";
      a.click();

      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Export failed", err);
    }
  };

  const handleClearCheque = async (transactionId: string) => {
    if (!confirm("Mark this cheque as cleared? The amount will then count as Paid.")) {
      return;
    }

    try {
      setClearingChequeId(transactionId);
      const res = await fetch(`/api/transaction/${transactionId}/clear-cheque`, {
        method: "POST",
      });
      const result = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(result?.message || "Failed to clear cheque");
      }

      await fetchData();
    } catch (error) {
      alert(
        error instanceof Error ? error.message : "Failed to clear cheque",
      );
    } finally {
      setClearingChequeId(null);
    }
  };

  const totalPages = Math.ceil(total / limit) || 1;

  const columns: ColumnDef<PaymentRow>[] = [
    {
      key: "requestNo",
      label: "Request No",
      sortable: true,
      render: (value, row) => (
        <HoverCard openDelay={200}>
          <HoverCardTrigger asChild>
            <span className="cursor-pointer">{String(value || "-")}</span>
          </HoverCardTrigger>
          <HoverCardContent side="right" align="start" className="w-[calc(100vw-2rem)] max-w-[500px] rounded-xl border bg-white shadow-2xl">
            <RecordHoverPreview
              title={row.requestNo}
              subtitle={<PersonName name={row.paymentTo} photo={row.paymentToPhoto} showAvatar={row.paymentToIsPerson} />}
              description={row.description || "-"}
              fields={[
                { label: "Payment Type", value: row.paymentType || "-" },
                { label: "FR Type", value: row.frType || "-" },
                { label: "Request Amount", value: `₹ ${Number(row.requestAmount || 0).toLocaleString("en-IN")}` },
                { label: "Paid Amount", value: `₹ ${Number(row.paidAmount || 0).toLocaleString("en-IN")}` },
                { label: "Balance Amount", value: `₹ ${Number(row.balanceAmount || 0).toLocaleString("en-IN")}` },
                { label: "Status", value: row.status || "-" },
                { label: "Priority", value: row.paymentPriority || row.priority || "-" },
                { label: "Requested By", value: <PersonName name={row.requestedBy} photo={row.requestedByPhoto} /> },
                { label: "Requested Date", value: row.requestedDate ? new Date(row.requestedDate).toLocaleDateString("en-IN") : "-" },
                { label: "Due Date", value: row.dueDate ? new Date(row.dueDate).toLocaleDateString("en-IN") : "-" },
                { label: "Approved", value: row.isApproved ? "Yes" : "No" },
                { label: "Approved By", value: <PersonName name={row.approvedBy} photo={row.approvedByPhoto} /> },
                { label: "Approved Date", value: row.approvedDate ? new Date(row.approvedDate).toLocaleDateString("en-IN") : "-" },
                { label: "Authorized", value: row.isAuthorized ? "Yes" : "No" },
                { label: "Authorized By", value: <PersonName name={row.authorizedBy} photo={row.authorizedByPhoto} /> },
                { label: "Authorization Date", value: row.authorizationDate ? new Date(row.authorizationDate).toLocaleDateString("en-IN") : "-" },
                { label: "Paid Date", value: row.paidDate ? new Date(row.paidDate).toLocaleDateString("en-IN") : "-" },
                { label: "Invoice No.", value: row.invoiceNo || "-" },
                { label: "Invoice Date", value: row.invoiceDate ? new Date(row.invoiceDate).toLocaleDateString("en-IN") : "-" },
                { label: "Vertical", value: row.vertical || "-" },
                { label: "Sub Vertical", value: row.subVertical || "-" },
                { label: "State", value: row.state || "-" },
                { label: "WO No.", value: row.woNo || "-" },
                { label: "WO Title", value: row.woTitle || "-" },
                { label: "Tender No.", value: row.tenderNo || "-" },
                { label: "Tender Description", value: row.tenderDesc || "-" },
                {
                  label: "Bank Fees",
                  value: row.bankFees?.length
                    ? `${row.bankFees.length} entr${row.bankFees.length === 1 ? "y" : "ies"} · ₹ ${row.bankFees.reduce((total, fee) => total + Number(fee.amount || 0), 0).toLocaleString("en-IN")}`
                    : "-",
                },
              ]}
            />
          </HoverCardContent>
        </HoverCard>
      ),
    },
    {
      key: "description",
      label: "Description",
      sortable: true,
      render: (value) => (
        <HoverCard openDelay={150}>
          <HoverCardTrigger asChild>
            <span className="truncate max-w-[200px] block cursor-default">
              {value}
            </span>
          </HoverCardTrigger>
          <HoverCardContent className="w-80 whitespace-pre-wrap text-sm">
            {value || "-"}
          </HoverCardContent>
        </HoverCard>
      ),
    },
    {
      key: "requestAmount",
      label: "Amount",
      sortable: true,
      render: (value) =>
        `₹ ${Number(value || 0).toLocaleString("en-IN")}`,
    },
    {
      key: "dueDate",
      label: "Due Date",
      render: (value) =>
        value ? new Date(value as string).toLocaleDateString("en-IN") : "-",
    },
    {
      key: "priority",
      label: "Priority",
      render: (value) => value || "-",
    },
    {
      key: "invoiceNo",
      label: "Invoice No.",
      render: (value) => value || "-",
    },
    {
      key: "invoiceDate",
      label: "Invoice Date",
      render: (value) =>
        value ? new Date(value as string).toLocaleDateString("en-IN") : "-",
    },
    {
      key: "paymentTo",
      label: "Department",
      render: (value, row) => (
        <HoverCard openDelay={150}>
          <HoverCardTrigger asChild>
            <div className="flex min-w-0 max-w-[200px] items-center gap-2 overflow-hidden cursor-default">
              <PersonName
                name={value as string}
                photo={row.paymentToPhoto}
                showAvatar={row.paymentToIsPerson}
                className="min-w-0 flex-1"
                nameClassName="truncate block"
              />
            </div>
          </HoverCardTrigger>
          <HoverCardContent className="w-80 whitespace-pre-wrap text-sm">
            {(value as string) || "-"}
          </HoverCardContent>
        </HoverCard>
      ),
    },
    {
      key: "status",
      label: "Status",
      render: (value, row) => (
        <div className="flex min-w-max items-center gap-2">
          <span>{String(value || "-")}</span>
          {row.pendingChequeTransactionId && (
            <Button
              size="sm"
              className="h-7 bg-green-600 px-2 text-xs hover:bg-green-500"
              disabled={clearingChequeId === row.pendingChequeTransactionId}
              onClick={() =>
                handleClearCheque(row.pendingChequeTransactionId as string)
              }
              title="Mark cheque as cleared"
            >
              {clearingChequeId === row.pendingChequeTransactionId ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <BadgeCheck className="h-3 w-3" />
              )}
              {clearingChequeId === row.pendingChequeTransactionId
                ? "Clearing..."
                : "Clear Cheque"}
            </Button>
          )}
        </div>
      ),
    },
    {
      key: "isApproved",
      label: "Approved",
      render: (value) =>
        value ? (
          <Check className="text-green-600" />
        ) : (
          <X className="text-red-600" />
        ),
    },
    {
      key: "isAuthorized",
      label: "Authorized",
      render: (value) =>
        value ? (
          <Check className="text-green-600" />
        ) : (
          <X className="text-red-600" />
        ),
    },
    {
      key: "requestedBy",
      label: "Requested By",
      render: (value, row) => <PersonName name={value as string} photo={row.requestedByPhoto} />,
    },
  ];

  return (
    <DataTable
      data={data}
      loading={loading}
      columns={columns}
      page={page}
      totalPages={totalPages}
      totalRecords={totalRecords}
      onPageChange={setPage}
      limit={limit}
      onLimitChange={setLimit}
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Search (min 3 chars)..."
      onExport={exportExcel}
      sortField={sortField}
      sortOrder={sortOrder}
      onSort={handleSort}
      renderActions={(row) => (
        <Button
          variant="ghost"
          size="icon"
          className="text-orange-500 hover:text-orange-700"
          onClick={() => router.push(`/payments/edit/${row._id}`)}
        >
          <Pencil className="h-4 w-4" />
        </Button>
      )}
      emptyMessage="No records found"
      title="Payments"
    />
  );
}