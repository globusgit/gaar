"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Pencil } from "lucide-react";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import PageHeader from "@/app/_components/PageHeader";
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
import MultiSelectDropdown from "@/app/_components/MultiSelectDropdown";
import { TASK_SOURCES } from "@/app/_components/taskConstants";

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

type TaskFilterOptions = {
  taskSources: string[];
  taskVerticals: string[];
  taskTypes: string[];
  subTaskTypes: string[];
};

const EMPTY_FILTER_OPTIONS: TaskFilterOptions = {
  taskSources: [],
  taskVerticals: [],
  taskTypes: [],
  subTaskTypes: [],
};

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
      <span className="w-28 shrink-0 font-medium text-muted-foreground">{label}</span>
      <span className="min-w-0 break-words text-foreground">{value || "-"}</span>
    </div>
  );
}

// Task ID cell: hovering it opens a card with every detail of the task.
function TaskIdHover({ task, now }: { task: Task; now: number }) {
  const assignedTo = (task.assignedToNames || []).map((employee) => employee.name).join(", ");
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
      <HoverCardContent align="start" className="max-h-[70vh] w-[26rem] max-w-[90vw] overflow-y-auto p-0">
        <div className="flex items-center justify-between gap-2 rounded-t-lg bg-cyan-900 px-3 py-2 text-white">
          <span className="text-sm font-semibold">{task.taskId}</span>
          <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_BADGE[task.status] || "bg-slate-100 text-slate-700"}`}>
            {task.status}
          </span>
        </div>
        <div className="space-y-2 p-3">
          <p className="whitespace-pre-wrap break-words text-sm">{task.description}</p>
          <div className="space-y-1.5 border-t pt-2">
            {task.taskSource && task.taskSource !== task.taskType && (
              <DetailRow label="Task Source" value={task.taskSource} />
            )}
            <DetailRow label="Task Type" value={task.taskType} />
            <DetailRow label="Vertical" value={task.taskVertical} />
            <DetailRow label="Sub-vertical" value={task.subTaskType} />
            <DetailRow label="Created By" value={task.createdByName || task.createdByEmpId} />
            <DetailRow label="Created On" value={formatDateTime(task.createdAt)} />
            <DetailRow label="Assigned By" value={task.assignedByName} />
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
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(20);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const [taskSourceFilter, setTaskSourceFilter] = useState<string[]>([]);
  const [taskVerticalFilter, setTaskVerticalFilter] = useState("");
  const [taskTypeFilter, setTaskTypeFilter] = useState("");
  const [subTaskTypeFilter, setSubTaskTypeFilter] = useState("");
  const [filterOptions, setFilterOptions] = useState<TaskFilterOptions>(EMPTY_FILTER_OPTIONS);

  const [projectNoSearch, setProjectNoSearch] = useState("");
  const [projectNoQuery, setProjectNoQuery] = useState("");
  const [workOrderNoSearch, setWorkOrderNoSearch] = useState("");
  const [workOrderNoQuery, setWorkOrderNoQuery] = useState("");
  const [tenderNoSearch, setTenderNoSearch] = useState("");
  const [tenderNoQuery, setTenderNoQuery] = useState("");

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { setProjectNoQuery(projectNoSearch); setPage(1); }, 350);
    return () => window.clearTimeout(timer);
  }, [projectNoSearch]);
  useEffect(() => {
    const timer = window.setTimeout(() => { setWorkOrderNoQuery(workOrderNoSearch); setPage(1); }, 350);
    return () => window.clearTimeout(timer);
  }, [workOrderNoSearch]);
  useEffect(() => {
    const timer = window.setTimeout(() => { setTenderNoQuery(tenderNoSearch); setPage(1); }, 350);
    return () => window.clearTimeout(timer);
  }, [tenderNoSearch]);

  const loadFilterOptions = useCallback(async () => {
    const params = new URLSearchParams();
    taskSourceFilter.forEach((source) => params.append("taskSource", source));
    if (taskVerticalFilter) params.set("taskVertical", taskVerticalFilter);
    if (taskTypeFilter) params.set("taskType", taskTypeFilter);
    try {
      const response = await fetch(`/api/tasks/filters?${params}`, { cache: "no-store" });
      if (response.ok) setFilterOptions(await response.json());
    } catch {
      // Non-fatal
    }
  }, [taskSourceFilter, taskVerticalFilter, taskTypeFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadFilterOptions(), 0);
    return () => window.clearTimeout(timer);
  }, [loadFilterOptions]);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ page: String(page), limit: String(size) });
    if (search) params.set("search", search);
    taskSourceFilter.forEach((source) => params.append("taskSource", source));
    if (taskVerticalFilter) params.set("taskVertical", taskVerticalFilter);
    if (taskTypeFilter) params.set("taskType", taskTypeFilter);
    if (subTaskTypeFilter) params.set("subTaskType", subTaskTypeFilter);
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
    taskSourceFilter,
    taskVerticalFilter,
    taskTypeFilter,
    subTaskTypeFilter,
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
        const response = await fetch("/api/employee/search?limit=200", { cache: "no-store" });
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
        if (row.status === "Assigned" && currentEmpId && row.assignedToEmpIds?.includes(currentEmpId)) {
          return (
            <div className="flex items-center gap-2">
              {badge}
              <Button size="sm" className="h-7 text-xs" disabled={busyId === row._id} onClick={() => runAction(row._id, "start_working")}>
                Start Working
              </Button>
            </div>
          );
        }
        if ((row.status === "In Progress" || row.status === "Suspended") && currentEmpId && row.assignedToEmpIds?.includes(currentEmpId)) {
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
      render: (_value, row) => row.createdByName || row.createdByEmpId,
    },
    {
      key: "age",
      label: "Age",
      render: (_value, row) => ageLabel(row.createdAt, row.closedAt, now),
    },
    {
      key: "assignedToNames",
      label: "Assigned To",
      render: (_value, row) => {
        const names = row.assignedToNames || [];
        if (!names.length) return "-";
        if (names.length === 1) return names[0].name;
        return `Team (${names.length})`;
      },
    },
    {
      key: "projectNo",
      label: "Project No",
      render: (_value, row) => row.projectNo?.number || "",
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
    <div className="flex flex-wrap items-center gap-2">
      <MultiSelectDropdown
        label="Task Source"
        options={filterOptions.taskSources}
        selected={taskSourceFilter}
        onChange={(values) => { setTaskSourceFilter(values); setPage(1); }}
        placeholder="All Sources"
      />
      <div>
        <Label className="mb-1 block text-xs font-semibold text-muted-foreground">Vertical</Label>
        <Select
          value={taskVerticalFilter}
          disabled={taskSourceFilter.length !== 1 || filterOptions.taskVerticals.length === 0}
          onValueChange={(value) => { setTaskVerticalFilter(value); setPage(1); }}
        >
          <SelectTrigger className="h-9 min-w-[190px]">
            <SelectValue placeholder={taskSourceFilter.length === 1 ? "All Verticals" : "Select a source first"} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">All Verticals</SelectItem>
            {filterOptions.taskVerticals.map((v) => (
              <SelectItem key={v} value={v}>{v}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div>
        <Label className="mb-1 block text-xs font-semibold text-muted-foreground">Task Type</Label>
        <Select
          value={taskTypeFilter}
          disabled={!taskSourceFilter.length}
          onValueChange={(value) => { setTaskTypeFilter(value); setSubTaskTypeFilter(""); setPage(1); }}
        >
          <SelectTrigger className="h-9 min-w-[190px]">
            <SelectValue placeholder={!taskSourceFilter.length ? "Select a source first" : "All Task Types"} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">All Task Types</SelectItem>
            {filterOptions.taskTypes.map((t) => (
              <SelectItem key={t} value={t}>{t}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div>
        <Label className="mb-1 block text-xs font-semibold text-muted-foreground">Sub-Task Type</Label>
        <Select
          value={subTaskTypeFilter}
          disabled={!taskTypeFilter}
          onValueChange={(value) => { setSubTaskTypeFilter(value); setPage(1); }}
        >
          <SelectTrigger className="h-9 min-w-[190px]">
            <SelectValue placeholder={!taskTypeFilter ? "Select a type first" : "All Sub-Task Types"} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">All Sub-Task Types</SelectItem>
            {filterOptions.subTaskTypes.map((t) => (
              <SelectItem key={t} value={t}>{t}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {(taskSourceFilter.length > 0 || taskVerticalFilter || taskTypeFilter || subTaskTypeFilter) && (
        <Button variant="outline" size="sm" className="h-9" onClick={() => { setTaskSourceFilter([]); setTaskVerticalFilter(""); setTaskTypeFilter(""); setSubTaskTypeFilter(""); setPage(1); }}>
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