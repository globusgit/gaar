"use client";

import { usePersistedState } from "@/lib/usePersistedState";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Pencil } from "lucide-react";
import DataTable, { ColumnDef } from "@/app/_components/DataTable";
import { RecordHoverPreview } from "@/app/_components/RecordHoverPreview";
import { PersonName } from "@/app/_components/PersonAvatar";
import { Button } from "@/components/ui/button";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { formatDate } from "@/lib/dateUtil";
import { manualReceivableAmount } from "@/lib/receivableCalculation";

interface ReceivableRow {
  _id: string;
  description?: string;
  receivableAmount?: number;
  enteredReceivableAmount?: number;
  balanceReceivableAmount?: number;
  invoiceNo?: string;
  invoiceDate?: string;
  paymentTo?: string;
  paymentFrom?: string;
  status?: string;
  dueDate?: string;
  vertical?: string;
  baseAmount?: number;
  gstAmount?: number;
  gstDeduction?: number;
  tdsDeduction?: number;
  penaltyDeduction?: number;
  otherDeduction?: number;
  type?: string;
  receivedAmount?: number;
  woNo?: string;
  woTitle?: string;
  subVertical?: string;
  owner?: string;
  ownerPhoto?: string | null;
  receivedDate?: string;
  tenderNo?: string;
  tenderDesc?: string;
  state?: string;
}

export default function ReceivablesPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const [data, setData] = useState<ReceivableRow[]>([]);
  const [search, setSearch] = usePersistedState("receivables:search", "");
  const [page, setPage] = usePersistedState("receivables:page", 1);
  const [total, setTotal] = useState(0);
  const sortField = "dueDate";
  const sortOrder = "desc";
  const [totalRecords, setTotalRecords] = useState(0);
  const [limit, setLimit] = usePersistedState("receivables:limit", 10);
  const [loading, setLoading] = useState(false);

  const fetchData = async () => {
    try {
      setLoading(true);
      const orgId = session?.user?.orgId;
      const res = await fetch(`/api/receivable?page=${page}&limit=${limit}&search=${search}&orgId=${orgId}&sortField=${sortField}&sortOrder=${sortOrder}`);
      const result = await res.json();
      setData((result.data || []).map((row: ReceivableRow) => ({
        ...row,
        receivableAmount: manualReceivableAmount({
          enteredReceivableAmount: row.enteredReceivableAmount,
          receivableAmount: row.receivableAmount,
        }),
      })));
      setTotal(result.total || 0);
      setTotalRecords(result.total || 0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [page, search, limit]);

  const handleExport = () => {
    if (!data.length) return;
    const headers = ["Description", "Amount", "Vertical", "Status", "Due Date"];
    const rows = data.map((item) => [
      item.description ?? "",
      item.receivableAmount ?? 0,
      item.vertical ?? "",
      item.status ?? "",
      item.dueDate ? item.dueDate.substring(0, 10) : "",
    ]);
    const csv = [
      headers.join(","),
      ...rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")),
    ].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `receivables-export-${Date.now()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const columns: ColumnDef<ReceivableRow>[] = [
    {
      key: "description",
      label: "Description",
      render: (value, row) => (
        <HoverCard openDelay={200}>
          <HoverCardTrigger asChild><span className="truncate max-w-[200px] block cursor-pointer">{value || "-"}</span></HoverCardTrigger>
          <HoverCardContent side="right" align="start" className="w-[calc(100vw-2rem)] max-w-[500px] rounded-xl border bg-white shadow-2xl">
            <RecordHoverPreview
              title={row.description || "Receivable"}
              subtitle={row.paymentFrom || row.paymentTo || "-"}
              fields={[
                { label: "Type", value: row.type || "-" },
                { label: "Receivable Amount", value: `₹ ${Number(row.receivableAmount || 0).toLocaleString("en-IN")}` },
                { label: "Entered Amount", value: `₹ ${Number(row.enteredReceivableAmount || 0).toLocaleString("en-IN")}` },
                { label: "Received Amount", value: `₹ ${Number(row.receivedAmount || 0).toLocaleString("en-IN")}` },
                { label: "Balance Amount", value: `₹ ${Number(row.balanceReceivableAmount || 0).toLocaleString("en-IN")}` },
                { label: "Base Amount", value: `₹ ${Number(row.baseAmount || 0).toLocaleString("en-IN")}` },
                { label: "GST Amount", value: `₹ ${Number(row.gstAmount || 0).toLocaleString("en-IN")}` },
                { label: "GST Deduction", value: `₹ ${Number(row.gstDeduction || 0).toLocaleString("en-IN")}` },
                { label: "TDS Deduction", value: `₹ ${Number(row.tdsDeduction || 0).toLocaleString("en-IN")}` },
                { label: "Penalty Deduction", value: `₹ ${Number(row.penaltyDeduction || 0).toLocaleString("en-IN")}` },
                { label: "Other Deduction", value: `₹ ${Number(row.otherDeduction || 0).toLocaleString("en-IN")}` },
                { label: "Status", value: row.status || "-" },
                { label: "Owner", value: <PersonName name={row.owner} photo={row.ownerPhoto} /> },
                { label: "Invoice No.", value: row.invoiceNo || "-" },
                { label: "Invoice Date", value: row.invoiceDate ? formatDate(row.invoiceDate) : "-" },
                { label: "Due Date", value: row.dueDate ? formatDate(row.dueDate) : "-" },
                { label: "Received Date", value: row.receivedDate ? formatDate(row.receivedDate) : "-" },
                { label: "Vertical", value: row.vertical || "-" },
                { label: "Sub Vertical", value: row.subVertical || "-" },
                { label: "State", value: row.state || "-" },
                { label: "WO No.", value: row.woNo || "-" },
                { label: "WO Title", value: row.woTitle || "-" },
                { label: "Tender No.", value: row.tenderNo || "-" },
                { label: "Tender Description", value: row.tenderDesc || "-" },
              ]}
            />
          </HoverCardContent>
        </HoverCard>
      ),
    },
    { key: "receivableAmount", label: "Amount", render: (value) => `₹${Number(value || 0).toLocaleString("en-IN")}` },
    { key: "balanceReceivableAmount", label: "Balance Amount", render: (value) => `₹${Number(value || 0).toLocaleString("en-IN")}` },
    { key: "invoiceNo", label: "Invoice No.", render: (value) => value || "-" },
    { key: "invoiceDate", label: "Invoice Date", render: (value) => value ? formatDate(value as string) : "-" },
    { key: "paymentFrom", label: "Department", render: (_value, row) => row.paymentTo || row.paymentFrom || "-" },
    { key: "status", label: "Status", render: (value) => value || "-" },
    { key: "dueDate", label: "Due Date", render: (value) => formatDate(value as string) },
  ];

  return (
    <DataTable
      data={data}
      loading={loading}
      columns={columns}
      page={page}
      totalPages={Math.ceil(total / limit) || 1}
      totalRecords={totalRecords}
      onPageChange={setPage}
      limit={limit}
      onLimitChange={setLimit}
      limitOptions={[5, 10, 20]}
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Search..."
      onCreate={() => router.push("/receivables/create")}
      createLabel="Receivable"
      onExport={handleExport}
      renderActions={(row) => (
        <Button variant="ghost" size="icon" className="text-orange-500 hover:text-orange-700" onClick={() => router.push(`/receivables/edit/${row._id}`)}>
          <Pencil className="h-4 w-4" />
        </Button>
      )}
      emptyMessage="No receivables found"
      title="Receivables"
    />
  );
}