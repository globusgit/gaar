"use client";

import { usePersistedState } from "@/lib/usePersistedState";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useQuery, keepPreviousData } from "@tanstack/react-query";

import { useSession } from "next-auth/react";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";

import DataTable, { ColumnDef } from "@/app/_components/DataTable";
import { RecordHoverPreview } from "@/app/_components/RecordHoverPreview";
import { PersonName } from "@/app/_components/PersonAvatar";
import { Pencil } from "lucide-react";
import { formatDate } from "@/lib/dateUtil";

type FundRequestRow = {
  _id: string;
  frNo: string;
  requestedDate: string;
  invoiceNo?: string;
  invoiceDate?: string;
  paymentTo?: string;
  paymentToPhoto?: string | null;
  paymentToIsPerson?: boolean;
  description: string;
  amount: number;
  status: string;
  requestedBy: string;
  requestedByPhoto?: string | null;
  isApproved: boolean;
  isAuthorized: boolean;
  frType?: string;
  paymentType?: string;
  woNo?: string;
  woTitle?: string;
  vertical?: string;
  subVertical?: string;
  approvedBy?: string;
  approvedByPhoto?: string | null;
  approvalDate?: string;
  authorizedBy?: string;
  authorizedByPhoto?: string | null;
  authorizationDate?: string;
  rejectedBy?: string;
  paymentPriority?: string;
  dueDate?: string;
  state?: string;
  tenderNo?: string;
  tenderDesc?: string;
  woDepartment?: string;
  bgMaturityDate?: string;
};

export default function FundRequestList() {
  const { data: session } = useSession();
  const router = useRouter();

  const [search, setSearch] = usePersistedState("fund-request:search", "");
  const [page, setPage] = usePersistedState("fund-request:page", 1);
  const [limit, setLimit] = usePersistedState("fund-request:limit", 10);
  const isAdmin = session?.user?.role === "ADMIN" || session?.user?.role === "SYS_ADMIN";
  const [scope, setScope] = usePersistedState<"all" | "mine">("fund-request:scope", isAdmin ? "all" : "mine");

  const [sortField, setSortField] = usePersistedState("fund-request:sortField", "createdAt");
  const [sortOrder, setSortOrder] = usePersistedState<"asc" | "desc">("fund-request:sortOrder", "desc");
  const [debouncedSearch, setDebouncedSearch] = useState(search);
  const [previewRows, setPreviewRows] = useState<Record<string, FundRequestRow>>({});
  const orgId = session?.user?.orgId;

  const loadPreviewRow = async (row: FundRequestRow) => {
    if (previewRows[row._id]) return;

    try {
      const res = await fetch(`/api/fund-request/${row._id}`);
      if (!res.ok) return;

      const detail = (await res.json()) as FundRequestRow;
      setPreviewRows((current) => ({ ...current, [row._id]: detail }));
    } catch (error) {
      console.error("Failed to load fund request preview", error);
    }
  };

  // Only reset to page 1 when the search text really changed - not on the
  // first render, otherwise a restored page would be thrown away.
  useEffect(() => {
    if (search === debouncedSearch) return;
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 400);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortOrder("asc");
    }
  };

  const badge = (val: boolean) =>
    val ? (
      <span className="text-green-600 font-bold text-lg">✔</span>
    ) : (
      <span className="text-red-600 font-bold text-lg">✖</span>
    );

  const {
    data: queryResult,
    isLoading,
  } = useQuery({
    queryKey: ["fund-requests", orgId, page, limit, debouncedSearch, sortField, sortOrder, scope],
    queryFn: async () => {
      const res = await fetch(
        `/api/fund-request?orgId=${orgId}&page=${page}&limit=${limit}&search=${debouncedSearch}&sortField=${sortField}&sortOrder=${sortOrder}&scope=${scope}`,
      );

      if (!res.ok) throw new Error("Failed to fetch fund requests");

      return res.json();
    },
    enabled: !!orgId,
    placeholderData: keepPreviousData,
  });

  const data: FundRequestRow[] = queryResult?.data || [];
  const totalPages: number = queryResult?.totalPages || 1;
  const totalRecords: number = queryResult?.total || 0;

  const handleExport = async () => {
    const orgId = session?.user?.orgId || "";

    const res = await fetch(
      `/api/fund-request/export?orgId=${orgId}&search=${encodeURIComponent(search)}&sortField=${sortField}&sortOrder=${sortOrder}&scope=${scope}`,
    );

    if (!res.ok) throw new Error("Failed to export fund requests");

    const blob = await res.blob();

    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "FundRequests.xlsx";
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const columns: ColumnDef<FundRequestRow>[] = [
    {
      key: "frNo",
      label: "FR No",
      sortable: true,
      render: (value, row) => {
        const previewRow = previewRows[row._id] || row;

        return (
          <HoverCard
            openDelay={200}
            onOpenChange={(open) => {
              if (open) void loadPreviewRow(row);
            }}
          >
            <HoverCardTrigger asChild>
              <span className="cursor-pointer">{String(value || "-")}</span>
            </HoverCardTrigger>
            <HoverCardContent side="right" align="start" className="w-[calc(100vw-2rem)] max-w-[500px] rounded-xl border bg-white shadow-2xl">
            <RecordHoverPreview
              title={previewRow.frNo}
              subtitle={<PersonName name={previewRow.paymentTo} photo={previewRow.paymentToPhoto} showAvatar={previewRow.paymentToIsPerson} />}
              description={previewRow.description || "-"}
              fields={[
                { label: "FR Type", value: previewRow.frType || "-" },
                { label: "Payment Type", value: previewRow.paymentType || "-" },
                { label: "Amount", value: `₹ ${Number(previewRow.amount || 0).toLocaleString("en-IN")}` },
                { label: "Status", value: previewRow.status || "-" },
                { label: "Priority", value: previewRow.paymentPriority || "-" },
                { label: "Requested By", value: <PersonName name={previewRow.requestedBy} photo={previewRow.requestedByPhoto} /> },
                { label: "Requested Date", value: previewRow.requestedDate ? formatDate(previewRow.requestedDate) : "-" },
                { label: "Due Date", value: previewRow.dueDate ? formatDate(previewRow.dueDate) : "-" },
                { label: "Approved", value: previewRow.isApproved ? "Yes" : "No" },
                { label: "Approved By", value: <PersonName name={previewRow.approvedBy} photo={previewRow.approvedByPhoto} /> },
                { label: "Approval Date", value: previewRow.approvalDate ? formatDate(previewRow.approvalDate) : "-" },
                { label: "Authorized", value: previewRow.isAuthorized ? "Yes" : "No" },
                { label: "Authorized By", value: <PersonName name={previewRow.authorizedBy} photo={previewRow.authorizedByPhoto} /> },
                { label: "Authorization Date", value: previewRow.authorizationDate ? formatDate(previewRow.authorizationDate) : "-" },
                { label: "Rejected By", value: previewRow.rejectedBy || "-" },
                { label: "Invoice No.", value: previewRow.invoiceNo || "-" },
                { label: "Invoice Date", value: previewRow.invoiceDate ? formatDate(previewRow.invoiceDate) : "-" },
                { label: "Vertical", value: previewRow.vertical || "-" },
                { label: "Sub Vertical", value: previewRow.subVertical || "-" },
                { label: "State", value: previewRow.state || "-" },
                { label: "WO No.", value: previewRow.woNo || "-" },
                { label: "WO Title", value: previewRow.woTitle || "-" },
                { label: "WO Department", value: previewRow.woDepartment || "-" },
                { label: "Tender No.", value: previewRow.tenderNo || "-" },
                { label: "Tender Description", value: previewRow.tenderDesc || "-" },
                { label: "BG Maturity Date", value: previewRow.bgMaturityDate ? formatDate(previewRow.bgMaturityDate) : "-" },
              ]}
            />
            </HoverCardContent>
          </HoverCard>
        );
      },
    },
    {
      key: "invoiceNo",
      label: "Invoice No.",
      render: (value) => value || "-",
    },
    {
      key: "invoiceDate",
      label: "Invoice Date",
      render: (value) => value ? formatDate(value as string) : "-",
    },
    {
      key: "paymentTo",
      label: "Department",
      render: (value, row) => (
        <HoverCard openDelay={150}>
          <HoverCardTrigger asChild>
            <div className="flex items-center gap-2 max-w-[200px] min-w-0 overflow-hidden cursor-default">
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
      key: "requestedDate",
      label: "Req. Date",
      render: (value) => formatDate(value as string),
    },
    {
      key: "description",
      label: "Description",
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
      key: "amount",
      label: "Amount",
      sortable: true,
      render: (value) => `₹ ${Number(value || 0).toLocaleString("en-IN")}`,
    },
    {
      key: "status",
      label: "Status",
    },
    {
      key: "requestedBy",
      label: "Requested By",
      render: (value, row) => <PersonName name={value as string} photo={row.requestedByPhoto} />,
    },
    {
      key: "isApproved",
      label: "Approved",
      render: (value) => badge(value as boolean),
    },
    {
      key: "isAuthorized",
      label: "Authorized",
      render: (value) => badge(value as boolean),
    },
  ];

  return (
    <DataTable
      data={data}
      loading={isLoading}
      columns={columns}
      page={page}
      totalPages={totalPages}
      totalRecords={totalRecords}
      onPageChange={setPage}
      limit={limit}
      onLimitChange={setLimit}
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Search..."
      onCreate={() => router.push("/fund-request/create")}
      createLabel="FR"
      onExport={handleExport}
      sortField={sortField}
      sortOrder={sortOrder}
      onSort={handleSort}
      renderActions={(row) => (
        <Button
          variant="ghost"
          size="icon"
          className="text-orange-500 hover:text-orange-700"
          onClick={() => router.push(`/fund-request/${row._id}`)}
        >
          <Pencil className="h-4 w-4" />
        </Button>
      )}
      emptyMessage="No Data Found"
      title="Fund Requests"
      filterSlot={
        isAdmin ? (
          <Select
            value={scope}
            onValueChange={(value) => {
              setScope(value as "all" | "mine");
              setPage(1);
            }}
          >
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Select scope" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Fund Requests</SelectItem>
              <SelectItem value="mine">My Fund Requests</SelectItem>
            </SelectContent>
          </Select>
        ) : null
      }
    />
  );
}