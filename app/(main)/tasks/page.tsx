"use client";

import { usePersistedState } from "@/lib/usePersistedState";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Pencil } from "lucide-react";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import PageHeader from "@/app/_components/PageHeader";
import { PersonAvatar, PersonName } from "@/app/_components/PersonAvatar";
import DataTable, { ColumnDef } from "@/app/_components/DataTable";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import SearchableSelect from "@/app/_components/SearchableSelect";

const TASK_MANAGE_ROLES = ["ADMIN", "DIRECTOR", "MANAGER", "HR"];

const STATUS_BADGE: Record<string, string> = {
  New: "bg-slate-100 text-slate-700",
  Assigned: "bg-amber-100 text-amber-800",
  "In Progress": "bg-sky-100 text-sky-800",
  Suspended: "bg-orange-100 text-orange-800",
  Done: "bg-emerald-100 text-emerald-800",
  Rejected: "bg-red-100 text-red-800",
};

const WORK_STATUS_OPTIONS = ["In Progress", "Done", "Suspended", "Rejected"];

type Reference = {
  number?: string;
  description?: string;
  vertical?: string;
  subVertical?: string;
  status?: string;
  state?: string;
};

type AssignedEmployee = { empId: string; name: string; photo?: string | null };

type Task = {
  _id: string;
  taskId: string;
  description: string;
  status: string;
  taskSource?: string;
  taskVertical?: string;
  taskType?: string;
  subTaskType?: string;
  createdByEmpId: string;
  createdByName?: string;
  createdByPhoto?: string | null;
  createdAt: string;
  assignedToEmpIds?: string[];
  isAssignedToMe?: boolean;
  assignedToNames?: AssignedEmployee[];
  assignedByEmpId?: string;
  assignedByName?: string;
  assignedByPhoto?: string | null;
  assignedAt?: string;
  endDate?: string;
  endTime?: string;
  projectNo?: Reference;
  workOrderNo?: Reference;
  tenderNo?: Reference;
  completedDate?: string;
  closedAt?: string;
};

// Task Type choices - same as the Create Task page.
const TASK_TYPE_OPTIONS = ["Internal", "Project"];

// Verticals / Sub-verticals live in the master lists (System List), exactly as
// on the Create Task page:
//   Verticals     -> listName "VERTICAL"
//   Sub-verticals -> listName = the parent vertical's name
async function fetchMasterList(listName: string): Promise<string[]> {
  try {
    const response = await fetch(`/api/system-list?listName=${encodeURIComponent(listName)}`, { cache: "no-store" });
    if (!response.ok) return [];
    const json = await response.json();
    const items: { listItem?: string; status?: string }[] = Array.isArray(json?.data) ? json.data : [];
    return items
      .filter((item) => item?.listItem && item.status !== "Inactive")
      .map((item) => String(item.listItem));
  } catch {
    return [];
  }
}

// Assigned To cell: shows the name (or "Team (n)") and, on hover, the full list
// of assigned employees with their photos.
function AssigneesHover({ employees }: { employees: AssignedEmployee[] }) {
  if (!employees.length) return <>-</>;
  const label = employees.length === 1 ? employees[0].name : `Team (${employees.length})`;
  return (
    <HoverCard openDelay={150} closeDelay={80}>
      <HoverCardTrigger asChild>
        <span className="inline-flex cursor-pointer items-center gap-2">
          <span className="flex shrink-0 -space-x-2">
            {employees.slice(0, 3).map((employee) => (
              <PersonAvatar
                key={employee.empId}
                name={employee.name}
                photo={employee.photo}
                size="xs"
                className={employees.length > 1 ? "ring-2 ring-white" : ""}
              />
            ))}
          </span>
          <span>{label}</span>
        </span>
      </HoverCardTrigger>
      <HoverCardContent
        align="start"
        collisionPadding={12}
        style={{ maxHeight: "var(--radix-hover-card-content-available-height)" }}
        className="w-72 max-w-[90vw] overflow-y-auto p-2"
      >
        <div className="mb-1 px-1 text-xs font-medium text-muted-foreground">
          Assigned To ({employees.length})
        </div>
        <ul className="space-y-1">
          {employees.map((employee) => (
            <li key={employee.empId} className="flex items-center gap-2 rounded-md px-1 py-1">
              <PersonAvatar name={employee.name} photo={employee.photo} size="sm" />
              <span className="min-w-0 flex-1 text-sm [overflow-wrap:anywhere]">{employee.name}</span>
              <span className="shrink-0 text-xs text-muted-foreground">{employee.empId}</span>
            </li>
          ))}
        </ul>
      </HoverCardContent>
    </HoverCard>
  );
}

function formatDate(value: string | undefined) {
  if (!value) return "-";
  return new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function formatDateTime(value: string | undefined) {
  if (!value) return "-";
  return new Date(value).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function ageLabel(createdAt: string, closedAt: string | undefined, now: number) {
  const start = new Date(createdAt).getTime();
  const end = closedAt ? new Date(closedAt).getTime() : now;
  const diffMs = Math.max(0, end - start);
  const days = Math.floor(diffMs / 86400000);
  const hours = Math.floor((diffMs % 86400000) / 3600000);
  return `${days}d ${hours}h`;
}

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2 text-xs">
      <span className="w-24 shrink-0 font-medium text-muted-foreground">{label}</span>
      <span className="min-w-0 break-words text-foreground">{value || "-"}</span>
    </div>
  );
}

// Task ID cell: hovering it opens a card with every detail of the task.
function TaskIdHover({ task, now }: { task: Task; now: number }) {
  const assignedTo = (task.assignedToNames || []).length ? (
    <div className="space-y-1">
      {(task.assignedToNames || []).map((employee) => (
        <PersonName key={employee.empId} name={employee.name} photo={employee.photo} size="xs" />
      ))}
    </div>
  ) : (
    ""
  );
  const endDate = task.endDate
    ? `${formatDate(task.endDate)}${task.endTime ? `, ${task.endTime}` : ""}`
    : "";
  const reference = (ref?: Reference) =>
    ref?.number ? (
      <span>
        {ref.number}
        {ref.status ? ` (${ref.status})` : ""}
        {ref.description ? <span className="block text-muted-foreground">{ref.description}</span> : null}
      </span>
    ) : (
      ""
    );

  return (
    <HoverCard openDelay={150} closeDelay={80}>
      <HoverCardTrigger asChild>
        <span className="cursor-pointer whitespace-nowrap font-semibold text-cyan-800 hover:underline">
          {task.taskId}
        </span>
      </HoverCardTrigger>
      <HoverCardContent
        align="start"
        collisionPadding={12}
        style={{ maxHeight: "var(--radix-hover-card-content-available-height)" }}
        className="w-[38rem] max-w-[92vw] overflow-y-auto p-0"
      >
        <div className="flex items-center justify-between gap-2 rounded-t-lg bg-cyan-900 px-3 py-2 text-white">
          <span className="text-sm font-semibold">{task.taskId}</span>
          <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_BADGE[task.status] || "bg-slate-100 text-slate-700"}`}>
            {task.status}
          </span>
        </div>
        <div className="space-y-2 p-3">
          <p className="whitespace-pre-wrap break-words text-sm">{task.description}</p>
          <div className="grid grid-cols-1 gap-x-6 gap-y-1.5 border-t pt-2 sm:grid-cols-2">
            {task.taskSource && task.taskSource !== task.taskType && (
              <DetailRow label="Task Source" value={task.taskSource} />
            )}
            <DetailRow label="Task Type" value={task.taskType} />
            <DetailRow label="Vertical" value={task.taskVertical} />
            <DetailRow label="Sub-vertical" value={task.subTaskType} />
            <DetailRow
              label="Created By"
              value={
                <PersonName
                  name={task.createdByName || task.createdByEmpId}
                  photo={task.createdByPhoto}
                  size="xs"
                />
              }
            />
            <DetailRow label="Created On" value={formatDateTime(task.createdAt)} />
            <DetailRow
              label="Assigned By"
              value={
                task.assignedByName ? (
                  <PersonName name={task.assignedByName} photo={task.assignedByPhoto} size="xs" />
                ) : (
                  ""
                )
              }
            />
            <DetailRow label="Assigned To" value={assignedTo} />
            <DetailRow label="Assigned On" value={formatDateTime(task.assignedAt)} />
            <DetailRow label="End Date" value={endDate} />
            {task.status === "Done" && <DetailRow label="Completed On" value={formatDateTime(task.completedDate)} />}
            <DetailRow label="Age" value={ageLabel(task.createdAt, task.closedAt, now)} />
            <DetailRow label="Project No" value={task.projectNo?.number} />
            <DetailRow label="Work-Order No" value={reference(task.workOrderNo)} />
            <DetailRow label="Tender No" value={reference(task.tenderNo)} />
          </div>
        </div>
      </HoverCardContent>
    </HoverCard>
  );
}

export default function TasksPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const role = session?.user?.role ?? "";
  const currentEmpId = session?.user?.username;
  const canManage = TASK_MANAGE_ROLES.includes(role);

  const [tasks, setTasks] = useState<Task[]>([]);
  const [employees, setEmployees] = useState<{ _id: string; empId: string; name: string }[]>([]);
  const [search, setSearch] = usePersistedState("tasks:search", "");
  const [page, setPage] = usePersistedState("tasks:page", 1);
  const [size, setSize] = usePersistedState("tasks:size", 10);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  // Filters: Task Type (Internal / Project), Vertical and Sub-vertical.
  // The Sub-vertical is stored on the task as `subTaskType`.
  const [taskTypeFilter, setTaskTypeFilter] = usePersistedState("tasks:taskTypeFilter", "");
  const [taskVerticalFilter, setTaskVerticalFilter] = usePersistedState("tasks:taskVerticalFilter", "");
  const [subVerticalFilter, setSubVerticalFilter] = usePersistedState("tasks:subVerticalFilter", "");
  const [verticalOptions, setVerticalOptions] = useState<string[]>([]);
  const [subVerticalOptions, setSubVerticalOptions] = useState<string[]>([]);

  const [projectNoSearch, setProjectNoSearch] = usePersistedState("tasks:projectNoSearch", "");
  const [projectNoQuery, setProjectNoQuery] = useState(projectNoSearch);
  const [workOrderNoSearch, setWorkOrderNoSearch] = usePersistedState("tasks:workOrderNoSearch", "");
  const [workOrderNoQuery, setWorkOrderNoQuery] = useState(workOrderNoSearch);
  const [tenderNoSearch, setTenderNoSearch] = usePersistedState("tasks:tenderNoSearch", "");
  const [tenderNoQuery, setTenderNoQuery] = useState(tenderNoSearch);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  // The debounced queries only reset the page when the typed value really
  // changed - not on the first render, otherwise a restored page would be lost.
  useEffect(() => {
    if (projectNoSearch === projectNoQuery) return;
    const timer = window.setTimeout(() => { setProjectNoQuery(projectNoSearch); setPage(1); }, 350);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectNoSearch]);
  useEffect(() => {
    if (workOrderNoSearch === workOrderNoQuery) return;
    const timer = window.setTimeout(() => { setWorkOrderNoQuery(workOrderNoSearch); setPage(1); }, 350);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workOrderNoSearch]);
  useEffect(() => {
    if (tenderNoSearch === tenderNoQuery) return;
    const timer = window.setTimeout(() => { setTenderNoQuery(tenderNoSearch); setPage(1); }, 350);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenderNoSearch]);

  // Verticals come from the master list.
  useEffect(() => {
    let cancelled = false;
    fetchMasterList("VERTICAL").then((list) => {
      if (!cancelled) setVerticalOptions(list);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Sub-vertical options depend on the selected Vertical.
  useEffect(() => {
    let cancelled = false;
    if (!taskVerticalFilter) {
      setSubVerticalOptions([]);
      return;
    }
    fetchMasterList(taskVerticalFilter).then((list) => {
      if (!cancelled) setSubVerticalOptions(list);
    });
    return () => {
      cancelled = true;
    };
  }, [taskVerticalFilter]);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ page: String(page), limit: String(size) });
    if (search) params.set("search", search);
    if (taskTypeFilter) params.set("taskType", taskTypeFilter);
    if (taskVerticalFilter) params.set("taskVertical", taskVerticalFilter);
    if (subVerticalFilter) params.set("subTaskType", subVerticalFilter);
    if (projectNoQuery) params.set("projectNo", projectNoQuery);
    if (workOrderNoQuery) params.set("workOrderNo", workOrderNoQuery);
    if (tenderNoQuery) params.set("tenderNo", tenderNoQuery);
    try {
      const response = await fetch(`/api/tasks?${params}`, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Unable to load tasks.");
      setTasks(result.tasks || []);
      setTotal(result.total || 0);
    } catch (requestError) {
      setTasks([]);
      setError(requestError instanceof Error ? requestError.message : "Unable to load tasks.");
    } finally {
      setLoading(false);
    }
  }, [
    page,
    size,
    search,
    taskTypeFilter,
    taskVerticalFilter,
    subVerticalFilter,
    projectNoQuery,
    workOrderNoQuery,
    tenderNoQuery,
  ]);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadTasks(), 0);
    return () => window.clearTimeout(timer);
  }, [loadTasks]);

  useEffect(() => {
    if (!canManage) return;
    (async () => {
      try {
        const response = await fetch("/api/employee/search?limit=200&activeOnly=true", { cache: "no-store" });
        if (response.ok) {
          const json = await response.json();
          setEmployees(Array.isArray(json?.data) ? json.data : Array.isArray(json?.employees) ? json.employees : []);
        }
      } catch {
        // Non-fatal
      }
    })();
  }, [canManage]);

  const runAction = useCallback(async (taskId: string, action: string, extra: Record<string, unknown> = {}) => {
    setBusyId(taskId);
    try {
      const response = await fetch(`/api/tasks/${taskId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...extra }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Unable to update task.");
      toast.success(result.message || "Task updated.");
      await loadTasks();
    } catch (actionError) {
      toast.error(actionError instanceof Error ? actionError.message : "Unable to update task.");
    } finally {
      setBusyId(null);
    }
  }, [loadTasks]);

  const columns = useMemo<ColumnDef<Task>[]>(() => [
    {
      key: "taskId",
      label: "Task ID",
      render: (_value, row) => <TaskIdHover task={row} now={now} />,
    },
    {
      key: "description",
      label: "Description",
      render: (_value, row) => (
        <span className="line-clamp-2 break-words">{row.description}</span>
      ),
    },
    {
      key: "status",
      label: "Task Status",
      render: (_value, row) => {
        const badge = <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_BADGE[row.status] || "bg-slate-100 text-slate-700"}`}>{row.status}</span>;
        if (row.status === "New" && canManage) {
          return (
            <div className="flex flex-col items-start gap-1">
              {badge}
              <AssignInline task={row} employees={employees} busyId={busyId} onAssign={(empId) => runAction(row._id, "assign", { assignedToEmpId: empId })} />
            </div>
          );
        }
        if (row.status === "Assigned" && (row.isAssignedToMe ?? (!!currentEmpId && !!row.assignedToEmpIds?.includes(currentEmpId)))) {
          return (
            <div className="flex items-center gap-2">
              {badge}
              <Button size="sm" className="h-7 text-xs" disabled={busyId === row._id} onClick={() => runAction(row._id, "start_working")}>
                Start Working
              </Button>
            </div>
          );
        }
        if ((row.status === "In Progress" || row.status === "Suspended") && (row.isAssignedToMe ?? (!!currentEmpId && !!row.assignedToEmpIds?.includes(currentEmpId)))) {
          return (
            <select
              className="h-8 rounded-md border bg-background px-2 text-xs font-medium"
              value={row.status}
              disabled={busyId === row._id}
              onChange={(e) => runAction(row._id, "update_status", { status: e.target.value })}
            >
              {WORK_STATUS_OPTIONS.map((option) => (
                <option key={option} value={option}>{option === "Rejected" ? "Reject" : option}</option>
              ))}
            </select>
          );
        }
        return badge;
      },
    },
    { key: "taskType", label: "Task Type", render: (_value, row) => row.taskType || "-" },
    {
      key: "createdByName",
      label: "Created By",
      render: (_value, row) => (
        <PersonName
          name={row.createdByName || row.createdByEmpId}
          photo={row.createdByPhoto}
          size="sm"
        />
      ),
    },
    {
      key: "age",
      label: "Age",
      render: (_value, row) => ageLabel(row.createdAt, row.closedAt, now),
    },
    {
      key: "assignedToNames",
      label: "Assigned To",
      render: (_value, row) => <AssigneesHover employees={row.assignedToNames || []} />,
    },
    {
      key: "workOrderNo",
      label: "Work-Order No",
      render: (_value, row) => row.workOrderNo?.number || "",
    },
    {
      key: "tenderNo",
      label: "Tender No",
      render: (_value, row) => row.tenderNo?.number || "",
    },
    {
      key: "endDate",
      label: "End Date",
      render: (_value, row) => formatDate(row.endDate),
    },
    {
      key: "endTime",
      label: "End Time",
      render: (_value, row) => row.endTime || "-",
    },
    {
      key: "completedDate",
      label: "Completed Date",
      render: (_value, row) => (row.status === "Done" ? formatDate(row.completedDate) : ""),
    },
  ], [canManage, currentEmpId, employees, busyId, runAction, now]);

  const filterSlot = (
    <div className="flex flex-wrap items-end gap-2">
      <div className="w-[190px]">
        <Label className="mb-1 block text-xs font-semibold text-muted-foreground">Task Type</Label>
        <SearchableSelect
          options={TASK_TYPE_OPTIONS}
          value={taskTypeFilter}
          onChange={(value) => { setTaskTypeFilter(value); setPage(1); }}
          placeholder="All Task Types"
          allLabel="All Task Types"
        />
      </div>
      <div className="w-[190px]">
        <Label className="mb-1 block text-xs font-semibold text-muted-foreground">Vertical</Label>
        <SearchableSelect
          options={verticalOptions}
          value={taskVerticalFilter}
          onChange={(value) => { setTaskVerticalFilter(value); setSubVerticalFilter(""); setPage(1); }}
          placeholder="All Verticals"
          allLabel="All Verticals"
        />
      </div>
      <div className="w-[190px]">
        <Label className="mb-1 block text-xs font-semibold text-muted-foreground">Sub-vertical</Label>
        <SearchableSelect
          options={subVerticalOptions}
          value={subVerticalFilter}
          onChange={(value) => { setSubVerticalFilter(value); setPage(1); }}
          placeholder="All Sub-verticals"
          allLabel="All Sub-verticals"
          disabled={!taskVerticalFilter}
        />
      </div>
      {(taskTypeFilter || taskVerticalFilter || subVerticalFilter) && (
        <Button
          variant="outline"
          size="sm"
          className="h-9"
          onClick={() => {
            setTaskTypeFilter("");
            setTaskVerticalFilter("");
            setSubVerticalFilter("");
            setPage(1);
          }}
        >
          Clear Filters
        </Button>
      )}
    </div>
  );

  return (
    <div className="w-full min-w-0 max-w-full space-y-4 overflow-x-hidden" style={{ contain: "inline-size" }}>
      
      <DataTable
        title="Tasks"
        data={tasks}
        loading={loading}
        columns={columns}
        page={page}
        totalPages={Math.max(1, Math.ceil(total / size))}
        totalRecords={total}
        onPageChange={setPage}
        limit={size}
        onLimitChange={(value) => { setSize(value); setPage(1); }}
        searchValue={search}
        onSearchChange={(value) => { setSearch(value); setPage(1); }}
        searchPlaceholder="Search by Task ID, description, project/WO/tender no..."
        onCreate={() => router.push("/tasks/create")}
        createLabel="Create Task"
        filterSlot={filterSlot}
        renderActions={(row) => (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-orange-500 hover:text-orange-700"
            title={canManage ? "Edit task" : "View task"}
            aria-label={canManage ? `Edit task ${row.taskId}` : `View task ${row.taskId}`}
            onClick={() => router.push(`/tasks/${row._id}/edit`)}
          >
            <Pencil className="h-4 w-4" />
          </Button>
        )}
        emptyMessage={error || "No tasks found."}
      />
      {error && <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
    </div>
  );
}

function AssignInline({ task, employees, busyId, onAssign }: { task: Task; employees: { _id: string; empId: string; name: string }[]; busyId: string | null; onAssign: (empId: string) => void }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");

  return (
    <div className="flex items-center gap-1">
      <Select
        open={open}
        onOpenChange={setOpen}
        value={value}
        onValueChange={(val) => { setValue(val); onAssign(val); setOpen(false); setValue(""); }}
      >
        <SelectTrigger className="h-8 text-xs w-auto min-w-[140px]">
          <SelectValue placeholder="Select employee..." />
        </SelectTrigger>
        <SelectContent>
          {employees.map((emp) => (
            <SelectItem key={emp._id} value={emp.empId}>{emp.name} ({emp.empId})</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}