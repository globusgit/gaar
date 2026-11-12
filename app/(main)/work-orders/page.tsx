"use client";

import { usePersistedState } from "@/lib/usePersistedState";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Pencil } from "lucide-react";
import DataTable, { ColumnDef } from "@/app/_components/DataTable";
import { WorkOrderPreview } from "@/app/_components/WorkOrderPreview";
import { Button } from "@/components/ui/button";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { WorkOrder } from "@/types/WorkOrder";

export default function WorkOrdersPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = usePersistedState("work-orders:search", "");
  const [page, setPage] = usePersistedState("work-orders:page", 1);
  const [limit, setLimit] = usePersistedState("work-orders:limit", 10);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);

  const fetchWorkOrders = async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/work-order?page=${page}&limit=${limit}&search=${search}&orgId=${session?.user?.orgId}`);
      const data = await res.json();
      setWorkOrders(data.data || []);
      setTotalPages(data.totalPages || 1);
      setTotalRecords(data.total || 0);
    } catch (error) {
      console.error("Error fetching work orders:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (session?.user?.orgId) fetchWorkOrders();
  }, [page, limit, search, session]);

  const preview = (value: unknown, row: WorkOrder) => (
    <HoverCard openDelay={200}>
      <HoverCardTrigger asChild><span className="cursor-pointer">{String(value || "-")}</span></HoverCardTrigger>
      <HoverCardContent side="right" align="start" className="w-[calc(100vw-2rem)] max-w-[500px] rounded-xl border bg-white shadow-2xl">
        <WorkOrderPreview workOrder={row} />
      </HoverCardContent>
    </HoverCard>
  );

  const hoverText = (value: unknown) => (
    <HoverCard openDelay={150}>
      <HoverCardTrigger asChild><span className="truncate max-w-[200px] block cursor-default">{String(value || "-")}</span></HoverCardTrigger>
      <HoverCardContent className="w-80 whitespace-pre-wrap text-sm">{String(value || "-")}</HoverCardContent>
    </HoverCard>
  );

  const exportExcel = async () => {
    const orgId = session?.user?.orgId;
    if (!orgId) return;

    const res = await fetch(
      `/api/work-order/export?orgId=${orgId}&search=${encodeURIComponent(search)}`,
    );
    if (!res.ok) throw new Error("Failed to export work orders");

    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "WorkOrders.xlsx";
    anchor.click();
    window.URL.revokeObjectURL(url);
  };

  const columns: ColumnDef<WorkOrder>[] = [
    { key: "woNo", label: "WO No", render: preview },
    { key: "woTitle", label: "Title", render: hoverText },
    { key: "tenderDesc", label: "Description", render: hoverText },
    { key: "client", label: "Client", render: (value) => value || "-" },
    { key: "tenderNo", label: "Tender No", render: (value) => value || "-" },
    { key: "status", label: "Status", render: (value) => value || "-" },
    { key: "woDate", label: "Start Date", render: (value) => value ? new Date(value as string).toLocaleDateString() : "" },
  ];

  return (
    <DataTable
      data={workOrders}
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
      searchPlaceholder="Search work orders..."
      onCreate={() => router.push("/work-orders/create")}
      createLabel="WO"
      onExport={exportExcel}
      renderActions={(row) => (
        <Button size="icon" variant="ghost" className="text-orange-500 hover:text-orange-700" onClick={() => router.push(`/work-orders/${row._id}`)}>
          <Pencil className="h-4 w-4" />
        </Button>
      )}
      emptyMessage="No Work Orders Found"
      title="Work Orders"
    />
  );
}