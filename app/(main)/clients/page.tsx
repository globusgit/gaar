"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, keepPreviousData } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { useSession } from "next-auth/react";

import DataTable, { ColumnDef } from "@/app/_components/DataTable";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { Pencil } from "lucide-react";
import * as XLSX from "xlsx";

type Client = {
  _id: string;
  client: string;
  clientId: string;
  website: string;
  phone: string;
  emailId: string;
  gstNo: string;
  address: string;
  accountDetails: string;
  state: string;
};

type SortField =
  | "createdAt"
  | "client"
  | "clientId"
  | "website"
  | "phone"
  | "emailId"
  | "state";

export default function ClientsPage() {
  const { data: session } = useSession();
  const router = useRouter();

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [sortField, setSortField] = useState<SortField>("createdAt");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortOrder("asc");
    }
  };

  const {
    data: queryResult,
    isLoading,
  } = useQuery({
    queryKey: [
      "clients",
      session?.user?.orgId,
      page,
      pageSize,
      search,
      sortField,
      sortOrder,
    ],
    queryFn: async () => {
      const res = await fetch(
        `/api/client?orgId=${session?.user?.orgId}&page=${page}&limit=${pageSize}&search=${search}&sortField=${sortField}&sortOrder=${sortOrder}`,
      );

      if (!res.ok) throw new Error("Failed to fetch clients");

      return res.json();
    },
    enabled: !!session?.user?.orgId,
    placeholderData: keepPreviousData,
  });

  const clients: Client[] = queryResult?.data || [];
  const totalPages: number = queryResult?.totalPages || 1;
  const totalRecords: number = queryResult?.total || 0;

  const exportExcel = () => {
    const sheet = XLSX.utils.json_to_sheet(clients);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet, "Clients");

    const excelBuffer = XLSX.write(wb, {
      bookType: "xlsx",
      type: "array",
    });

    const blob = new Blob([excelBuffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });

    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "Clients.xlsx";
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const columns: ColumnDef<Client>[] = [
    {
      key: "client",
      label: "Client",
      width: "20%",
      sortable: true,
      render: (value, row) => (
        <HoverCard>
          <HoverCardTrigger asChild>
            <span className="cursor-pointer">{value || "—"}</span>
          </HoverCardTrigger>
          <HoverCardContent align="start" className="w-96 p-4">
            <div className="space-y-3">
              <div>
                <p className="font-semibold text-slate-900">{row.client || "—"}</p>
                <p className="text-xs text-muted-foreground">{row.clientId || "—"}</p>
              </div>
              <dl className="grid grid-cols-[7rem_1fr] gap-x-3 gap-y-2 text-sm">
                <dt className="font-medium text-slate-600">Website</dt>
                <dd className="break-words">{row.website || "—"}</dd>
                <dt className="font-medium text-slate-600">Phone</dt>
                <dd className="break-words">{row.phone || "—"}</dd>
                <dt className="font-medium text-slate-600">Email</dt>
                <dd className="break-words">{row.emailId || "—"}</dd>
                <dt className="font-medium text-slate-600">GST Number</dt>
                <dd className="break-words">{row.gstNo || "—"}</dd>
                <dt className="font-medium text-slate-600">State</dt>
                <dd className="break-words">{row.state || "—"}</dd>
                <dt className="font-medium text-slate-600">Address</dt>
                <dd className="break-words whitespace-pre-wrap">{row.address || "—"}</dd>
                <dt className="font-medium text-slate-600">Account Details</dt>
                <dd className="break-words whitespace-pre-wrap">{row.accountDetails || "—"}</dd>
              </dl>
            </div>
          </HoverCardContent>
        </HoverCard>
      ),
    },
    {
      key: "clientId",
      label: "Client ID",
      width: "12%",
      sortable: true,
    },
    {
      key: "website",
      label: "Website",
      width: "12%",
      sortable: true,
    },
    {
      key: "phone",
      label: "Phone",
      width: "10%",
      sortable: true,
    },
    {
      key: "emailId",
      label: "Email",
      width: "14%",
      sortable: true,
    },
    {
      key: "address",
      label: "Address",
      width: "16%",
      render: (value) => (
        <div className="min-w-48 whitespace-pre-wrap break-words">{value || ""}</div>
      ),
    },
    {
      key: "accountDetails",
      label: "Account Details",
      width: "16%",
      render: (value) => (
        <div className="min-w-48 whitespace-pre-wrap break-words">{value || ""}</div>
      ),
    },
  ];
  
  return (
    <DataTable
      data={clients}
      loading={isLoading}
      columns={columns}
      page={page}
      totalPages={totalPages}
      totalRecords={totalRecords}
      onPageChange={setPage}
      limit={pageSize}
      onLimitChange={setPageSize}
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Universal Search..."
      onCreate={() => router.push("/clients/create")}
      createLabel="Client"
      onExport={exportExcel}
      sortField={sortField}
      sortOrder={sortOrder}
      onSort={(field) => handleSort(field as SortField)}
      renderActions={(row) => (
        <Button
          variant="ghost"
          size="icon"
          className="text-orange-500 hover:text-orange-700"
          onClick={() => router.push(`/clients/${row._id}`)}
        >
          <Pencil className="h-4 w-4" />
        </Button>
      )}
      emptyMessage="No Clients Found"
      title="Client Listing"
    />
  );
}
