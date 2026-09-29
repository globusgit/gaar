"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import PageHeader from "@/app/_components/PageHeader";
import EmployeeMultiSelect from "@/app/_components/EmployeeMultiSelect";
import SearchableSelect from "@/app/_components/SearchableSelect";
import { TASK_SOURCES } from "@/app/_components/taskConstants";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Check, ChevronsUpDown } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";

const TASK_MANAGE_ROLES = ["ADMIN", "DIRECTOR", "MANAGER", "HR"];

type Employee = { _id: string; empId: string; name: string };
type TaskTypeEntry = { name: string; subTypes: string[] };

// /api/task-types returns [{ name, subTypes }]; tolerate plain strings too so a
// single malformed entry can never crash the select components.
function normalizeTaskTypes(raw: unknown): TaskTypeEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((entry) =>
      typeof entry === "string"
        ? { name: entry, subTypes: [] as string[] }
        : {
            name: String((entry as TaskTypeEntry)?.name ?? ""),
            subTypes: Array.isArray((entry as TaskTypeEntry)?.subTypes)
              ? (entry as TaskTypeEntry).subTypes.map(String)
              : [],
          },
    )
    .filter((entry) => entry.name);
}

// /api/employee/search returns { data: [...] }.
function normalizeEmployees(json: { data?: unknown; employees?: unknown }): Employee[] {
  const list = Array.isArray(json?.data) ? json.data : Array.isArray(json?.employees) ? json.employees : [];
  return list as Employee[];
}

function cleanReference(value: { number?: string }) {
  return value.number?.trim() ? value : undefined;
}

async function postJson(url: string, body: unknown) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.message || "Request failed.");
  return result;
}

export default function CreateTaskPage() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const canManage = TASK_MANAGE_ROLES.includes(session?.user?.role ?? "");

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [taskVerticalOptions, setTaskVerticalOptions] = useState<string[]>([]);
  const [taskTypes, setTaskTypes] = useState<TaskTypeEntry[]>([]);

  const [description, setDescription] = useState("");
  const [taskSource, setTaskSource] = useState("");
  const [taskVertical, setTaskVertical] = useState("");
  const [taskType, setTaskType] = useState("");
  const [subTaskType, setSubTaskType] = useState("");
  const [assignedToEmpIds, setAssignedToEmpIds] = useState<string[]>([]);
  const [projectNo, setProjectNo] = useState({ number: "", description: "", vertical: "", subVertical: "", status: "", state: "" });
  const [workOrderNo, setWorkOrderNo] = useState({ number: "", description: "", vertical: "", subVertical: "", status: "", state: "" });
  const [tenderNo, setTenderNo] = useState({ number: "", description: "", vertical: "", subVertical: "", status: "", state: "" });
  const [endDate, setEndDate] = useState("");
  const [endTime, setEndTime] = useState("");
  const [descriptionError, setDescriptionError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState("");

  useEffect(() => {
    if (!canManage) return;
    (async () => {
      try {
        const response = await fetch("/api/employee/search?limit=200", { cache: "no-store" });
        if (response.ok) setEmployees(normalizeEmployees(await response.json()));
      } catch {
        // Non-fatal
      }
    })();
  }, [canManage]);

  useEffect(() => {
    (async () => {
      try {
        const response = await fetch("/api/task-verticals", { cache: "no-store" });
        if (response.ok) setTaskVerticalOptions((await response.json()).taskVerticals || []);
      } catch {
        // Non-fatal
      }
    })();
  }, []);

  const scopeReady = taskSource && (taskSource !== "Project" || taskVertical);

  useEffect(() => {
    (async () => {
      if (!scopeReady) {
        setTaskTypes([]);
        return;
      }
      try {
        const params = new URLSearchParams({ taskSource });
        if (taskSource === "Project") params.set("taskVertical", taskVertical);
        const response = await fetch(`/api/task-types?${params}`, { cache: "no-store" });
        if (response.ok) setTaskTypes(normalizeTaskTypes((await response.json()).taskTypes));
      } catch {
        // Non-fatal
      }
    })();
  }, [scopeReady, taskSource, taskVertical]);

  const subTypeOptions = useMemo(
    () => taskTypes.find((entry) => entry.name === taskType)?.subTypes || [],
    [taskTypes, taskType],
  );

  const handleTaskSourceChange = (nextValue: string) => {
    setTaskSource(nextValue);
    setTaskVertical("");
    setTaskType("");
    setSubTaskType("");
  };

  const handleTaskVerticalChange = (nextValue: string) => {
    setTaskVertical(nextValue);
    setTaskType("");
    setSubTaskType("");
  };

  const handleTaskTypeChange = (nextValue: string) => {
    setTaskType(nextValue);
    setSubTaskType("");
  };

  const handleAddTaskVertical = async (name: string) => {
    try {
      await postJson("/api/task-verticals", { name });
      setTaskVerticalOptions((prev) => (prev.includes(name) ? prev : [...prev, name].sort()));
      handleTaskVerticalChange(name);
      toast.success("Task vertical added.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to add task vertical.");
    }
  };

  const handleAddTaskType = async (name: string) => {
    try {
      await postJson("/api/task-types", { name, taskSource, taskVertical: taskSource === "Project" ? taskVertical : undefined });
      setTaskTypes((prev) => (prev.some((entry) => entry.name === name) ? prev : [...prev, { name, subTypes: [] }]));
      handleTaskTypeChange(name);
      toast.success("Task type added.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to add task type.");
    }
  };

  const handleAddSubTaskType = async (name: string) => {
    try {
      await postJson("/api/task-types/sub-types", {
        name,
        taskType,
        taskSource,
        taskVertical: taskSource === "Project" ? taskVertical : undefined,
      });
      setTaskTypes((prev) =>
        prev.map((entry) =>
          entry.name === taskType && !entry.subTypes.includes(name)
            ? { ...entry, subTypes: [...entry.subTypes, name] }
            : entry,
        ),
      );
      setSubTaskType(name);
      toast.success("Sub-task type added.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to add sub-task type.");
    }
  };

  const handleSubmit = async () => {
    setServerError("");
    if (!description.trim()) {
      setDescriptionError(true);
      return;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          description,
          taskSource: taskSource || undefined,
          taskVertical: taskSource === "Project" ? taskVertical : undefined,
          taskType,
          subTaskType,
          assignedToEmpIds: canManage ? assignedToEmpIds : [],
          projectNo: cleanReference(projectNo),
          workOrderNo: cleanReference(workOrderNo),
          tenderNo: cleanReference(tenderNo),
          endDate: endDate || undefined,
          endTime: endTime || undefined,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setServerError(result.message || "Failed to create task.");
        return;
      }
      router.push("/tasks");
      router.refresh();
    } catch (err) {
      console.error(err);
      setServerError("Something went wrong while creating the task.");
    } finally {
      setLoading(false);
    }
  };

  if (status === "loading") {
    return (
      <div className="space-y-4 px-0 md:px-4 lg:px-8">
        <PageHeader title="Create Task" />
      </div>
    );
  }

  return (
    <div className="space-y-4 px-0 md:px-4 lg:px-8">
      <PageHeader title="Create Task" />
      <Card className="shadow-sm">
        <CardHeader>
          <CardTitle className="text-2xl">Task Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-8">
          {serverError && (
            <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {serverError}
            </div>
          )}

          <div className="space-y-2">
            <Label>Description <span className="text-red-500">*</span></Label>
            <Textarea
              placeholder="Describe what needs to be done..."
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (descriptionError) setDescriptionError(false);
              }}
              rows={4}
              className={descriptionError ? "border-red-500" : ""}
            />
            {descriptionError && <p className="text-xs text-red-500">* This is Mandatory</p>}
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="space-y-2">
              <Label>Task Source</Label>
              <SearchableSelect
                options={TASK_SOURCES}
                value={taskSource}
                onChange={handleTaskSourceChange}
                placeholder="Search task source..."
              />
            </div>
            {taskSource === "Project" && (
              <div className="space-y-2">
                <Label>Task Vertical</Label>
                <SearchableSelect
                  options={taskVerticalOptions}
                  value={taskVertical}
                  onChange={handleTaskVerticalChange}
                  onAddNew={handleAddTaskVertical}
                  placeholder="Search or add a vertical..."
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="space-y-2">
              <Label>Task Type</Label>
              <SearchableSelect
                options={taskTypes.map((entry) => entry.name)}
                value={taskType}
                onChange={handleTaskTypeChange}
                onAddNew={handleAddTaskType}
                placeholder="Search or add a task type..."
                disabled={!scopeReady}
                disabledMessage={
                  !taskSource
                    ? "Select a task source first."
                    : taskSource === "Project"
                      ? "Select a task vertical first."
                      : undefined
                }
              />
            </div>
            <div className="space-y-2">
              <Label>Sub-Task Type</Label>
              <SearchableSelect
                options={subTypeOptions}
                value={subTaskType}
                onChange={setSubTaskType}
                onAddNew={handleAddSubTaskType}
                placeholder="Search or add a sub-task type..."
                disabled={!taskType}
                disabledMessage={!taskType ? "Select a task type first." : undefined}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Assign To</Label>
            {canManage ? (
              <>
                <EmployeeMultiSelect
                  employees={employees}
                  selectedEmpIds={assignedToEmpIds}
                  onChange={setAssignedToEmpIds}
                  placeholder="Leave unassigned (status: New)"
                />
                <p className="text-xs text-muted-foreground">Select one employee, or several to assign the task to a team. Leave blank to assign later from the Tasks list.</p>
              </>
            ) : (
              <>
                <div className="rounded-md border bg-muted/40 px-3 py-2 text-sm">
                  {session?.user?.employeeName || "You"} <span className="text-xs text-muted-foreground">(self-assigned)</span>
                </div>
                <p className="text-xs text-muted-foreground">Tasks you create are always assigned to yourself.</p>
              </>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <ReferenceField label="Project No" value={projectNo} onChange={setProjectNo} />
            <ReferenceField label="Work-Order No" value={workOrderNo} onChange={setWorkOrderNo} />
            <ReferenceField label="Tender No" value={tenderNo} onChange={setTenderNo} />
          </div>
          <p className="-mt-4 text-xs text-muted-foreground">Leave all three blank to mark this as an internal task.</p>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label>End Date</Label>
              <input
                type="date"
                className="h-9 w-full rounded-md border bg-white px-3 text-sm outline-none focus:border-cyan-600"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>End Time</Label>
              <input
                type="time"
                className="h-9 w-full rounded-md border bg-white px-3 text-sm outline-none focus:border-cyan-600"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
              />
            </div>
          </div>

          <div className="flex justify-end gap-4 border-t border-gray-100 pt-6">
            <Button variant="outline" onClick={() => router.push("/tasks")} className="bg-orange-700 text-white hover:bg-orange-500">
              Cancel
            </Button>
            <Button onClick={handleSubmit} disabled={loading} className="bg-cyan-900 hover:bg-cyan-700">
              {loading ? "Creating..." : "Create Task"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

type ReferenceValue = {
  number: string;
  description: string;
  vertical: string;
  subVertical: string;
  status: string;
  state: string;
};

const EMPTY_REFERENCE: ReferenceValue = {
  number: "",
  description: "",
  vertical: "",
  subVertical: "",
  status: "",
  state: "",
};

function ReferenceField({ label, value, onChange }: { label: string; value: ReferenceValue; onChange: (value: ReferenceValue) => void }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const isWorkOrder = label === "Work-Order No";
  const searchable = isWorkOrder || label === "Tender No";
  const endpoint = isWorkOrder ? "/api/work-order/search" : "/api/tender/search";
  useEffect(() => {
    if (!open || !searchable) return;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const param = isWorkOrder ? "search" : "q";
        const res = await fetch(`${endpoint}?${param}=${encodeURIComponent(search)}`, { cache: "no-store" });
        const json = await res.json();
        setItems(res.ok && Array.isArray(json.data) ? json.data : []);
      } catch { setItems([]); }
      finally { setLoading(false); }
    }, 250);
    return () => clearTimeout(timer);
  }, [open, search, searchable, isWorkOrder, endpoint]);
  const choose = (item: any) => {
    const number = String(isWorkOrder ? item.woNo || "" : item.tenderNo || "");
    const description = String(isWorkOrder ? item.woTitle || item.description || "" : item.description || "");
    onChange({ ...value, number, description,
      vertical: String(item.vertical || value.vertical || ""),
      subVertical: String(item.subVertical || value.subVertical || ""),
      status: String(item.status || value.status || ""),
      state: String(item.state || value.state || ""),
    });
    setOpen(false);
  };
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      {searchable ? (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button type="button" variant="outline" role="combobox" className="h-9 w-full justify-between font-normal">
              <span className="truncate">{value.number || `Search ${label}...`}</span>
              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-[--radix-popover-trigger-width] p-0">
            <Command shouldFilter={false}>
              <CommandInput placeholder={`Search ${label}...`} value={search} onValueChange={setSearch} />
              <CommandList>
                {loading && <div className="p-3 text-sm text-muted-foreground">Searching...</div>}
                {!loading && items.length === 0 && <CommandEmpty>No matching records found.</CommandEmpty>}
                <CommandGroup>
                  {items.map((item, index) => {
                    const no = String(isWorkOrder ? item.woNo || "" : item.tenderNo || "");
                    const desc = String(isWorkOrder ? item.woTitle || item.description || "" : item.description || "");
                    return <CommandItem key={`${no}-${index}`} value={no} onSelect={() => choose(item)}>
                      <Check className={`mr-2 h-4 w-4 ${value.number === no ? "opacity-100" : "opacity-0"}`} />
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">{no}</span>
                        {desc && <span className="block truncate text-xs text-muted-foreground">{desc}</span>}
                      </span>
                    </CommandItem>;
                  })}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      ) : (
        <input type="text" className="h-9 w-full rounded-md border bg-white px-3 text-sm outline-none focus:border-cyan-600" placeholder="Number" value={value.number} onChange={(e) => onChange({ ...value, number: e.target.value })} />
      )}
      <input type="text" className="h-9 w-full rounded-md border bg-white px-3 text-sm outline-none focus:border-cyan-600" placeholder="Description" value={value.description} onChange={(e) => onChange({ ...value, description: e.target.value })} />
    </div>
  );
}