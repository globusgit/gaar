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

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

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

type DashboardRow = {
  empId: string;
  name: string;
  photo: string | null;
  assignedCount: number;
  completedCount: number;
  pendingCount: number;
  suspendedCount: number;
  assignedTasks: TaskSummary[];
  completedTasks: TaskSummary[];
  pendingTasks: TaskSummary[];
  suspendedTasks: TaskSummary[];
};

type DashboardStats = {
  total: number;
  completed: number;
  pending: number;
  suspended: number;
};

type DashboardResponse = {
  rows: DashboardRow[];
  total: number;
  stats: {
    overall: DashboardStats;
    my: DashboardStats;
    assignedToMe: DashboardStats;
  };
};

async function fetchTaskDashboard(
  search: string,
): Promise<DashboardResponse> {
  const params = new URLSearchParams();

  if (search) {
    params.set("search", search);
  }

  const res = await fetch(
    `/api/tasks/dashboard?${params.toString()}`,
    {
      cache: "no-store",
    },
  );

  if (!res.ok) {
    throw new Error("Failed to fetch the task dashboard");
  }

  return res.json() as Promise<DashboardResponse>;
}

function formatDate(value: string | null) {
  if (!value) {
    return "—";
  }

  return new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function rowClassForRow(row: DashboardRow) {
  const base = "text-black [&_td]:text-black";

  if (row.assignedCount === 0) {
    return base;
  }

  if (row.pendingCount >= 2) {
    return `${base} bg-red-400 hover:bg-red-300`;
  }

  if (row.pendingCount === 1) {
    return `${base} bg-yellow-300 hover:bg-yellow-200`;
  }

  if (row.completedCount === row.assignedCount) {
    return `${base} bg-green-400 hover:bg-green-300`;
  }

  return base;
}

function TaskCountCell({
  count,
  tasks,
  emptyLabel,
  title,
  employeeName,
}: {
  count: number;
  tasks: TaskSummary[];
  kind: "assigned" | "completed" | "pending" | "suspended";
  emptyLabel: string;
  title: string;
  employeeName: string;
}) {
  const [open, setOpen] = useState(false);

  if (count === 0) {
    return (
      <span className="inline-flex min-w-[2rem] justify-center rounded-full px-3 py-1 text-sm font-semibold text-black">
        0
      </span>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title={`View ${title.toLowerCase()}`}
        className="inline-flex min-w-[2rem] cursor-pointer justify-center rounded-full px-3 py-1 text-sm font-semibold text-black transition hover:ring-2 hover:ring-cyan-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
      >
        {count}
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex max-h-[85vh] w-full flex-col gap-4 p-5 sm:max-w-4xl sm:p-6">
          <DialogHeader className="space-y-2">
            <DialogTitle className="text-lg">
              {title} — {employeeName}
            </DialogTitle>

            <DialogDescription>
              {count} {count === 1 ? "task" : "tasks"}
            </DialogDescription>
          </DialogHeader>

          <div className="min-h-0 flex-1 overflow-auto rounded-lg border">
            {tasks.length === 0 ? (
              <p className="p-8 text-center text-muted-foreground">
                {emptyLabel}
              </p>
            ) : (
              <table className="w-full caption-bottom text-sm">
                <thead className="sticky top-0 z-10 bg-cyan-200 shadow-sm">
                  <tr className="border-b">
                    <th className="w-12 px-4 py-3 text-left font-bold">
                      #
                    </th>

                    <th className="whitespace-nowrap px-4 py-3 text-left font-bold">
                      Task ID
                    </th>

                    <th className="px-4 py-3 text-left font-bold">
                      Description
                    </th>

                    <th className="whitespace-nowrap px-4 py-3 text-left font-bold">
                      Status
                    </th>

                    <th className="whitespace-nowrap px-4 py-3 text-left font-bold">
                      Assigned Date
                    </th>

                    <th className="whitespace-nowrap px-4 py-3 text-left font-bold">
                      End Date
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {tasks.map((task, index) => (
                    <tr
                      key={`${task.taskId}-${index}`}
                      className="border-b last:border-b-0 hover:bg-slate-50"
                    >
                      <td className="px-4 py-3 text-muted-foreground">
                        {index + 1}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 font-semibold">
                        {task.taskId}
                      </td>

                      <td className="min-w-[16rem] px-4 py-3 text-muted-foreground">
                        {task.description}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3">
                        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
                          {task.status}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3">
                        {formatDate(task.assignedAt)}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3">
                        {formatDate(task.endDate)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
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
  });

  const rows: DashboardRow[] = data?.rows ?? [];
  const overallStats = data?.stats?.overall;
  const myStats = data?.stats?.my;
  const assignedToMeStats = data?.stats?.assignedToMe;

  const handleExport = () => {
    if (!rows.length) {
      return;
    }

    const header =
      "Emp ID,Name,Assigned,Pending,Completed,Suspended\n";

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
        ].join(","),
      ),
    ].join("\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "task-dashboard.csv";
    link.click();

    URL.revokeObjectURL(url);
  };

  if (status === "loading") {
    return (
      <div className="p-8 text-center text-gray-500">
        Loading session...
      </div>
    );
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
              <ArrowLeft
                className="h-5 w-5"
                aria-hidden="true"
              />
            </Link>
          }
        />

        <div className="mt-6 mb-6 flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 md:flex-row md:items-center md:justify-between">
          <div className="relative w-full max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />

            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search employee name or ID..."
              className="h-11 w-full rounded-lg border border-slate-200 py-2 pl-10 pr-3 text-sm outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20"
            />
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-2">
              <span className="size-3 rounded-full border bg-white" />
              No tasks
            </span>

            <span className="flex items-center gap-2">
              <span className="size-3 rounded-full bg-green-400" />
              All completed
            </span>

            <span className="flex items-center gap-2">
              <span className="size-3 rounded-full bg-yellow-300" />
              1 pending
            </span>

            <span className="flex items-center gap-2">
              <span className="size-3 rounded-full bg-red-400" />
              2+ pending
            </span>
          </div>
        </div>

        <div className="mb-6 grid grid-cols-1 gap-5 md:grid-cols-3">
          <DashboardCard
            title="Overall Tasks"
            stats={overallStats}
          />

          <DashboardCard
            title="My Tasks"
            stats={myStats}
          />

          <DashboardCard
            title="Tasks assigned to me"
            stats={assignedToMeStats}
          />
        </div>

        <div className="mb-5 flex justify-end">
          <Button
            variant="outline"
            onClick={handleExport}
            className="h-10 gap-2 px-4"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
        </div>

        <div className="overflow-x-auto rounded-xl border bg-white shadow">
          <Table>
            <TableHeader className="bg-cyan-200 shadow-sm">
              <TableRow>
                <TableHead className="whitespace-nowrap px-5 py-4 font-bold">
                  Emp ID
                </TableHead>

                <TableHead className="whitespace-nowrap px-5 py-4 font-bold">
                  Name
                </TableHead>

                <TableHead className="whitespace-nowrap px-5 py-4 text-center font-bold">
                  Assigned Tasks
                </TableHead>

                <TableHead className="whitespace-nowrap px-5 py-4 text-center font-bold">
                  Completed Tasks
                </TableHead>

                <TableHead className="whitespace-nowrap px-5 py-4 text-center font-bold">
                  Pending Tasks
                </TableHead>

                <TableHead className="whitespace-nowrap px-5 py-4 text-center font-bold">
                  Suspended Tasks
                </TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {isLoading && (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="px-5 py-8 text-center text-gray-500"
                  >
                    Loading...
                  </TableCell>
                </TableRow>
              )}

              {!!error && (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="px-5 py-8 text-center text-red-500"
                  >
                    Failed to load the task dashboard.
                  </TableCell>
                </TableRow>
              )}

              {!isLoading && !error && rows.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="px-5 py-8 text-center text-gray-500"
                  >
                    No employees found.
                  </TableCell>
                </TableRow>
              )}

              {!isLoading &&
                !error &&
                rows.map((row) => (
                  <TableRow
                    key={row.empId}
                    className={rowClassForRow(row)}
                  >
                    <TableCell className="px-5 py-4">
                      {row.empId}
                    </TableCell>

                    <TableCell className="px-5 py-4 font-medium">
                      <div className="flex items-center gap-3">
                        <PersonAvatar
                          name={row.name}
                          photo={row.photo}
                          size="sm"
                        />

                        <span>{row.name}</span>
                      </div>
                    </TableCell>

                    <TableCell className="px-5 py-4 text-center">
                      <TaskCountCell
                        count={row.assignedCount}
                        tasks={row.assignedTasks}
                        kind="assigned"
                        emptyLabel="No tasks assigned."
                        title="Assigned Tasks"
                        employeeName={row.name}
                      />
                    </TableCell>

                    <TableCell className="px-5 py-4 text-center">
                      <TaskCountCell
                        count={row.completedCount}
                        tasks={row.completedTasks}
                        kind="completed"
                        emptyLabel="Nothing completed yet."
                        title="Completed Tasks"
                        employeeName={row.name}
                      />
                    </TableCell>

                    <TableCell className="px-5 py-4 text-center">
                      <TaskCountCell
                        count={row.pendingCount}
                        tasks={row.pendingTasks}
                        kind="pending"
                        emptyLabel="Nothing pending."
                        title="Pending Tasks"
                        employeeName={row.name}
                      />
                    </TableCell>

                    <TableCell className="px-5 py-4 text-center">
                      <TaskCountCell
                        count={row.suspendedCount}
                        tasks={row.suspendedTasks}
                        kind="suspended"
                        emptyLabel="Nothing suspended."
                        title="Suspended Tasks"
                        employeeName={row.name}
                      />
                    </TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </div>

        <div className="mt-5 px-1 text-sm text-muted-foreground">
          Total Employees: {rows.length}
        </div>
      </div>
    </div>
  );
}

function DashboardCard({
  title,
  stats,
}: {
  title: string;
  stats?: DashboardStats;
}) {
  return (
    <div className="rounded-xl border bg-white p-5 shadow-sm sm:p-6">
      <h3 className="mb-4 text-sm font-semibold text-slate-500">
        {title}
      </h3>

      <div className="grid grid-cols-2 gap-4">
        <Stat
          label="Total"
          value={stats?.total ?? 0}
        />

        <Stat
          label="Closed"
          value={stats?.completed ?? 0}
        />

        <Stat
          label="Pending"
          value={stats?.pending ?? 0}
        />

        <Stat
          label="Suspended"
          value={stats?.suspended ?? 0}
        />
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
}: {
  label: string;
  value: number;
}) {
  return (
    <div className="rounded-lg border bg-slate-50 px-4 py-4 text-center">
      <div className="text-2xl font-bold">
        {value}
      </div>

      <div className="mt-1 text-xs text-slate-500">
        {label}
      </div>
    </div>
  );
}