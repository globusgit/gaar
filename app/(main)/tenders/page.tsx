"use client";

import { usePersistedState } from "@/lib/usePersistedState";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Pencil } from "lucide-react";
import DataTable, { ColumnDef } from "@/app/_components/DataTable";
import { TenderPreview } from "@/app/_components/TenderPreview";
import { Button } from "@/components/ui/button";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";

interface Tender {
  _id: string;
  tenderNo: string;
  description: string;
  tenderDate: string;
  tenderType: string;
  status: string;
  position: string;
  tenderingDepartment: string;
  client: string;
  tenderValue: number;
  emdAmount: number;
  bgAmount: number;
}

export default function TenderListingPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const [data, setData] = useState<Tender[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = usePersistedState("tenders:page", 1);
  const [limit, setLimit] = usePersistedState("tenders:limit", 10);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);
  const [search, setSearch] = usePersistedState("tenders:search", "");

  async function fetchTenders() {
    try {
      setLoading(true);
      const orgId = session?.user?.orgId;
      const res = await fetch(`/api/tender?page=${page}&limit=${limit}&search=${search}&orgId=${orgId}`);
      const json = await res.json();
      setData(json.data || []);
      setTotalPages(json.totalPages || 1);
      setTotalRecords(json.total || 0);
    } catch (error) {
      console.log("Fetch Tender Error:", error);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (session?.user?.orgId) fetchTenders();
  }, [page, limit, search, session]);

  const columns: ColumnDef<Tender>[] = [
    {
      key: "tenderNo",
      label: "Tender No",
      render: (value, row) => (
        <HoverCard openDelay={200}>
          <HoverCardTrigger asChild><span className="cursor-pointer">{value}</span></HoverCardTrigger>
          <HoverCardContent side="right" align="start" className="w-[calc(100vw-2rem)] max-w-[500px] rounded-xl border bg-white shadow-2xl">
            <TenderPreview tender={row} />
          </HoverCardContent>
        </HoverCard>
      ),
    },
    {
      key: "description",
      label: "Description",
      render: (value) => (
        <HoverCard openDelay={150}>
          <HoverCardTrigger asChild>
            <span className="truncate max-w-[220px] block cursor-default">
              {value || "-"}
            </span>
          </HoverCardTrigger>
          <HoverCardContent className="w-80 whitespace-pre-wrap text-sm">
            {value || "-"}
          </HoverCardContent>
        </HoverCard>
      ),
    },
    {
      key: "tenderingDepartment",
      label: "Department",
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
    {
      key: "client",
      label: "Client",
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
    { key: "tenderValue", label: "Tender Value", render: (value) => `₹${Number(value || 0).toLocaleString("en-IN")}` },
    { key: "status", label: "Status" },
    { key: "position", label: "Position" },
    { key: "emdAmount", label: "EMD", render: (value) => `₹${Number(value || 0).toLocaleString("en-IN")}` },
    { key: "bgAmount", label: "BG", render: (value) => `₹${Number(value || 0).toLocaleString("en-IN")}` },
    { key: "tenderDate", label: "Tender Date", render: (value) => value ? new Date(value as string).toLocaleDateString() : "-" },
  ];

  const exportExcel = async () => {
    const orgId = session?.user?.orgId;
    if (!orgId) return;
    const res = await fetch(`/api/tender/export?orgId=${orgId}`);
    if (!res.ok) throw new Error("Failed to export tenders");
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "tenders.xlsx";
    anchor.click();
    window.URL.revokeObjectURL(url);
  };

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
      limitOptions={[10, 25, 50, 100]}
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Search tenders..."
      onCreate={() => router.push("/tenders/create")}
      createLabel="Tender"
      onExport={exportExcel}
      renderActions={(row) => (
        <Button variant="ghost" size="icon" className="text-orange-500 hover:text-orange-700" onClick={() => router.push(`/tenders/${row._id}`)}>
          <Pencil className="h-4 w-4" />
        </Button>
      )}
      emptyMessage="No Tenders Found"
      title="Tenders"
    />
  );
}