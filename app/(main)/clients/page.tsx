"use client";

import { usePersistedState } from "@/lib/usePersistedState";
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
import { RecordHoverPreview } from "@/app/_components/RecordHoverPreview";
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

  const [search, setSearch] = usePersistedState("clients:search", "");
  const [page, setPage] = usePersistedState("clients:page", 1);
  const [pageSize, setPageSize] = usePersistedState("clients:pageSize", 10);

  const [sortField, setSortField] = usePersistedState<SortField>("clients:sortField", "createdAt");
  const [sortOrder, setSortOrder] = usePersistedState<"asc" | "desc">("clients:sortOrder", "desc");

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
        <HoverCard openDelay={200}>
          <HoverCardTrigger asChild>
            <span className="block max-w-[200px] cursor-pointer truncate">{value || "—"}</span>
          </HoverCardTrigger>
          <HoverCardContent side="right" align="start" className="w-[calc(100vw-2rem)] max-w-[500px] rounded-xl border bg-white shadow-2xl">
            <RecordHoverPreview
              title={row.client || "Client"}
              subtitle={row.clientId || "-"}
              description={row.accountDetails}
              descriptionLabel="Account Details"
              fields={[
                { label: "Website", value: row.website || "-" },
                { label: "Phone", value: row.phone || "-" },
                { label: "Email", value: row.emailId || "-" },
                { label: "GST Number", value: row.gstNo || "-" },
                { label: "State", value: row.state || "-" },
                { label: "Address", value: row.address || "-" },
              ]}
            />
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
        <span className="block max-w-[200px] cursor-default truncate">{value || ""}</span>
      ),
    },
    {
      key: "accountDetails",
      label: "Account Details",
      width: "16%",
      render: (value) => (
        <HoverCard openDelay={150}>
          <HoverCardTrigger asChild>
            <span className="truncate max-w-[200px] block cursor-default">
              {value || "-"}
            </span>
          </HoverCardTrigger>
          <HoverCardContent className="w-80 whitespace-pre-wrap text-sm">
            {value || "-"}
          </HoverCardContent>
        </HoverCard>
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