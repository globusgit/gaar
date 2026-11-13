"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { ArrowLeft, Download, Search } from "lucide-react";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

// [COMMENTED OUT - task popup feature disabled for now]
// import {
//   Dialog,
//   DialogContent,
//   DialogDescription,
//   DialogHeader,
//   DialogTitle,
// } from "@/components/ui/dialog";

import PageHeader from "@/app/_components/PageHeader";
import { PersonAvatar } from "@/app/_components/PersonAvatar";
import { Button } from "@/components/ui/button";

type TaskSummary = {
  taskId: string;
  description: string;
  status: string;
  assignedAt: string | null;
  endDate: string | null;
  endTime: string | null;
};

type CardStats = {
  total: number;
  pending: number;
  completed: number;
  suspended: number;
  rejected: number;
};

type DashboardRow = {
  empId: string;
  name: string;
  photo: string | null;
  assignedCount: number;
  completedCount: number;
  pendingCount: number;
  suspendedCount: number;
  rejectedCount: number;
  assignedTasks: TaskSummary[];
  completedTasks: TaskSummary[];
  pendingTasks: TaskSummary[];
  suspendedTasks: TaskSummary[];
  rejectedTasks: TaskSummary[];
};

// The API returns stats as { overall, my, assignedToMe }; "my" is the set of
// tasks assigned BY the logged-in user.
type DashboardResponse = {
  rows: DashboardRow[];
  total: number;
  stats?: {
    overall?: CardStats;
    my?: CardStats;
    assignedToMe?: CardStats;
  };
};

const EMPTY_STATS: CardStats = { total: 0, pending: 0, completed: 0, suspended: 0, rejected: 0 };

async function fetchTaskDashboard(search: string): Promise<DashboardResponse> {
  const params = new URLSearchParams();
  if (search) params.set("search", search);
  const res = await fetch(`/api/tasks/dashboard?${params.toString()}`, {
    cache: "no-store",
  });
  if (!res.ok) throw new Error("Failed to fetch the task dashboard");
  return res.json() as Promise<DashboardResponse>;
}

// [COMMENTED OUT - only used by the task popup, which is disabled for now]
// function formatDate(value: string | null) {
//   if (!value) return "—";
//   return new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
// }

// Pending count decides the row's colour:
//   0 pending  -> green   (all caught up)
//   1 pending  -> yellow  (watch)
//   2+ pending -> red     (falling behind)
//   no tasks assigned at all -> white
function rowClassForRow(assignedCount: number, pendingCount: number) {
  if (assignedCount === 0) return "bg-white hover:bg-slate-50 border-l-4 border-l-slate-200";
  if (pendingCount >= 2) return "bg-red-500 hover:bg-red-400 border-l-4 border-l-red-500";
  if (pendingCount === 1) return "bg-amber-500 hover:bg-amber-400 border-l-4 border-l-amber-400";
  return "bg-emerald-500 hover:bg-emerald-400 border-l-4 border-l-emerald-500";
}

// One summary card: big total + Pending / Completed / Suspended breakdown.
function StatCard({ title, stats, accent }: { title: string; stats: CardStats; accent: string }) {
  const items = [
    { label: "Pending", value: stats.pending, color: "text-amber-600" },
    { label: "Completed", value: stats.completed, color: "text-emerald-600" },
    { label: "Suspended", value: stats.suspended, color: "text-red-600" },
    { label: "Rejected", value: stats.rejected ?? 0, color: "text-rose-700" },
  ];
  return (
    <div className={`rounded-xl border border-slate-200 border-t-4 bg-white p-4 shadow-sm ${accent}`}>
      <div className="flex items-baseline justify-between">
        <h3 className="text-sm font-semibold text-slate-700">{title}</h3>
        <div className="text-right">
          <div className="text-3xl font-bold leading-none text-slate-900">{stats.total}</div>
          <div className="mt-1 text-xs text-muted-foreground">Total</div>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-4 gap-2 border-t pt-3">
        {items.map((item) => (
          <div key={item.label} className="text-center">
            <div className={`text-xl font-semibold ${item.color}`}>{item.value}</div>
            <div className="text-xs text-muted-foreground">{item.label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Count badge. The click-to-open task popup (Dialog) is currently disabled,
// so the count is shown as plain, non-clickable text.
// The original popup logic is kept below, commented out, so it can be restored later.
function TaskCountCell({
  count,
}: {
  count: number;
  tasks: TaskSummary[];
  kind: "assigned" | "completed" | "pending" | "suspended" | "rejected";
  emptyLabel: string;
  title: string;
  employeeName: string;
}) {
  // [COMMENTED OUT - popup state]
  // const [open, setOpen] = useState(false);

  return (
    <span className="inline-flex min-w-[2rem] justify-center rounded-full px-2.5 py-1 text-sm font-semibold text-black">
      {count}
    </span>
  );

  // ---------------------------------------------------------------------------
  // [COMMENTED OUT - original clickable popup logic]
  // ---------------------------------------------------------------------------
  // Clickable count badge. Clicking opens a large, scrollable dialog listing
  // every task in the bucket (Assigned / Completed / Pending / Suspended) as a table.
  //
  // function TaskCountCell({
  //   count,
  //   tasks,
  //   emptyLabel,
  //   title,
  //   employeeName,
  // }: {
  //   count: number;
  //   tasks: TaskSummary[];
  //   kind: "assigned" | "completed" | "pending" | "suspended";
  //   emptyLabel: string;
  //   title: string;
  //   employeeName: string;
  // }) {
  //   const [open, setOpen] = useState(false);
  //
  //   if (count === 0) {
  //     return (
  //       <span className="inline-flex min-w-[2rem] justify-center rounded-full px-2.5 py-1 text-sm font-semibold text-black">
  //         0
  //       </span>
  //     );
  //   }
  //
  //   return (
  //     <>
  //       <button
  //         type="button"
  //         onClick={() => setOpen(true)}
  //         title={`View ${title.toLowerCase()}`}
  //         className="inline-flex min-w-[2rem] cursor-pointer justify-center rounded-full px-2.5 py-1 text-sm font-semibold text-black transition hover:ring-2 hover:ring-cyan-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
  //       >
  //         {count}
  //       </button>
  //
  //       <Dialog open={open} onOpenChange={setOpen}>
  //         <DialogContent className="flex max-h-[85vh] w-full flex-col gap-3 sm:max-w-4xl">
  //           <DialogHeader>
  //             <DialogTitle className="text-lg">
  //               {title} — {employeeName}
  //             </DialogTitle>
  //             <DialogDescription>
  //               {count} {count === 1 ? "task" : "tasks"}
  //             </DialogDescription>
  //           </DialogHeader>
  //
  //           {/* Scrollable table area */}
  //           <div className="min-h-0 flex-1 overflow-auto rounded-lg border">
  //             {tasks.length === 0 ? (
  //               <p className="p-6 text-center text-muted-foreground">{emptyLabel}</p>
  //             ) : (
  //               <table className="w-full caption-bottom text-sm">
  //                 <thead className="sticky top-0 z-10 bg-cyan-200 shadow-sm">
  //                   <tr className="border-b">
  //                     <th className="w-12 px-3 py-2 text-left font-bold">#</th>
  //                     <th className="whitespace-nowrap px-3 py-2 text-left font-bold">Task ID</th>
  //                     <th className="px-3 py-2 text-left font-bold">Description</th>
  //                     <th className="whitespace-nowrap px-3 py-2 text-left font-bold">Status</th>
  //                     <th className="whitespace-nowrap px-3 py-2 text-left font-bold">Assigned Date</th>
  //                     <th className="whitespace-nowrap px-3 py-2 text-left font-bold">End Date</th>
  //                   </tr>
  //                 </thead>
  //                 <tbody>
  //                   {tasks.map((task, index) => (
  //                     <tr key={`${task.taskId}-${index}`} className="border-b last:border-b-0 hover:bg-slate-50">
  //                       <td className="px-3 py-2 text-muted-foreground">{index + 1}</td>
  //                       <td className="whitespace-nowrap px-3 py-2 font-semibold">{task.taskId}</td>
  //                       <td className="min-w-[16rem] px-3 py-2 text-muted-foreground">{task.description}</td>
  //                       <td className="whitespace-nowrap px-3 py-2">
  //                         <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
  //                           {task.status}
  //                         </span>
  //                       </td>
  //                       <td className="whitespace-nowrap px-3 py-2">{formatDate(task.assignedAt)}</td>
  //                       <td className="whitespace-nowrap px-3 py-2">{formatDate(task.endDate)}</td>
  //                     </tr>
  //                   ))}
  //                 </tbody>
  //               </table>
  //             )}
  //           </div>
  //         </DialogContent>
  //       </Dialog>
  //     </>
  //   );
  // }
}

export default function TaskDashboardPage() {
  const { data: session, status } = useSession();
  const orgId = session?.user?.orgId ?? "";
  const [search, setSearch] = useState("");

  const { data, error, isLoading } = useQuery({
    queryKey: ["task-dashboard", orgId, search],
    queryFn: () => fetchTaskDashboard(search),
    placeholderData: keepPreviousData,
    enabled: !!orgId,
    // Always show fresh numbers: other directors create/assign tasks too.
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    refetchInterval: 30_000,
  });

  const rows: DashboardRow[] = data?.rows ?? [];
  const cards = {
    overall: data?.stats?.overall ?? EMPTY_STATS,
    assignedByMe: data?.stats?.my ?? EMPTY_STATS,
    assignedToMe: data?.stats?.assignedToMe ?? EMPTY_STATS,
  };

  const handleExport = () => {
    if (!rows.length) {
      return;
    }

    const header = "Emp ID,Name,Assigned,Pending,Completed,Suspended,Rejected\n";

    const csv = [
      header,
      ...rows.map((row) =>
        [
          row.empId,
          `"${row.name.replace(/"/g, '""')}"`,
          row.assignedCount,
          row.pendingCount,
          row.completedCount,
          row.suspendedCount,
          row.rejectedCount ?? 0,
        ].join(","),
      ),
    ].join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "task-dashboard.csv";
    link.click();

    URL.revokeObjectURL(url);
  };

  if (status === "loading") {
    return <div className="p-8 text-center text-gray-500">Loading session...</div>;
  }

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-[1800px]">
        <PageHeader
          title="Task Dashboard"
          action={
            <Link
              href="/dashboard"
              aria-label="Back"
              title="Back"
              className="inline-flex size-9 items-center justify-center rounded-full text-white hover:bg-white/20"
            >
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            </Link>
          }
        />

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          <StatCard title="Overall (All Directors)" stats={cards.overall} accent="border-t-cyan-500" />
          <StatCard title="Tasks Assigned By Me" stats={cards.assignedByMe} accent="border-t-violet-500" />
          <StatCard title="Tasks Assigned To Me" stats={cards.assignedToMe} accent="border-t-emerald-500" />
        </div>

        <div className="mt-4 mb-4 flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm md:flex-row md:items-center md:justify-between">
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search employee name or ID..."
              className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500"
            />
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full border border-slate-300 bg-white" /> No tasks</span>
              <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-emerald-700" /> 0 pending</span>
              <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-amber-700" /> 1 pending</span>
              <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-red-700" /> 2+ pending</span>
            </div>
            <Button variant="outline" onClick={handleExport} className="h-10 gap-2 px-4">
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border bg-white shadow">
          <Table>
            <TableHeader className="sticky top-0 z-10 bg-cyan-200 shadow-sm">
              <TableRow>
                <TableHead className="font-bold">Emp ID</TableHead>
                <TableHead className="font-bold">Name</TableHead>
                <TableHead className="font-bold text-center">Assigned Tasks</TableHead>
                <TableHead className="font-bold text-center">Completed Tasks</TableHead>
                <TableHead className="font-bold text-center">Pending Tasks</TableHead>
                <TableHead className="font-bold text-center">Suspended Tasks</TableHead>
                <TableHead className="font-bold text-center">Rejected Tasks</TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {isLoading && (
                <TableRow>
                  <TableCell colSpan={7} className="py-6 text-center text-gray-500">
                    Loading...
                  </TableCell>
                </TableRow>
              )}

              {!!error && (
                <TableRow>
                  <TableCell colSpan={7} className="py-6 text-center text-red-500">
                    Failed to load the task dashboard.
                  </TableCell>
                </TableRow>
              )}

              {!isLoading && !error && rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="py-6 text-center text-gray-500">
                    No employees found.
                  </TableCell>
                </TableRow>
              )}

              {!isLoading &&
                !error &&
                rows.map((row) => (
                  <TableRow key={row.empId} className={rowClassForRow(row.assignedCount, row.pendingCount)}>
                    <TableCell>{row.empId}</TableCell>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        <PersonAvatar name={row.name} photo={row.photo} size="md" />
                        <span>{row.name}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-center">
                      <TaskCountCell
                        count={row.assignedCount}
                        tasks={row.assignedTasks}
                        kind="assigned"
                        emptyLabel="No tasks assigned."
                        title="Assigned Tasks"
                        employeeName={row.name}
                      />
                    </TableCell>
                    <TableCell className="text-center">
                      <TaskCountCell
                        count={row.completedCount}
                        tasks={row.completedTasks}
                        kind="completed"
                        emptyLabel="Nothing completed yet."
                        title="Completed Tasks"
                        employeeName={row.name}
                      />
                    </TableCell>
                    <TableCell className="text-center">
                      <TaskCountCell
                        count={row.pendingCount}
                        tasks={row.pendingTasks}
                        kind="pending"
                        emptyLabel="Nothing pending."
                        title="Pending Tasks"
                        employeeName={row.name}
                      />
                    </TableCell>
                    <TableCell className="text-center">
                      <TaskCountCell
                        count={row.suspendedCount}
                        tasks={row.suspendedTasks}
                        kind="suspended"
                        emptyLabel="Nothing suspended."
                        title="Suspended Tasks"
                        employeeName={row.name}
                      />
                    </TableCell>
                    <TableCell className="text-center">
                      <TaskCountCell
                        count={row.rejectedCount ?? 0}
                        tasks={row.rejectedTasks ?? []}
                        kind="rejected"
                        emptyLabel="Nothing rejected."
                        title="Rejected Tasks"
                        employeeName={row.name}
                      />
                    </TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </div>

        <div className="mt-4 text-sm text-muted-foreground">Total Employees: {rows.length}</div>
      </div>
    </div>
  );
}