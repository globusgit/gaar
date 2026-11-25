"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { useSession } from "next-auth/react";
import PageHeader from "@/app/_components/PageHeader";
import EmployeeMultiSelect from "@/app/_components/EmployeeMultiSelect";
import SearchableSelect from "@/app/_components/SearchableSelect";
import ReferenceDetailCard, { EMPTY_REFERENCE, ReferenceValue } from "@/app/_components/TaskReferenceDetailCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

// Roles allowed to assign a task to someone else - everyone else's tasks are
// always self-assigned. Keep in sync with TASK_MANAGE_ROLES in
// app/api/tasks/_lib/tasks.js
const TASK_MANAGE_ROLES = ["ADMIN", "DIRECTOR", "MANAGER", "HR"];

type Employee = { _id: string; empId: string; name: string; photo?: string };

// Task Type choices. "Project" tasks also capture Work-Order and Tender details.
const TASK_TYPE_OPTIONS = ["Internal", "Project"];

// /api/employee/search returns { data: [...] }.
function normalizeEmployees(json: { data?: unknown; employees?: unknown }): Employee[] {
  const list = Array.isArray(json?.data) ? json.data : Array.isArray(json?.employees) ? json.employees : [];
  return list as Employee[];
}

// GAAR keeps Verticals / Sub-Verticals in the master lists (System List):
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

function cleanReference(value: ReferenceValue) {
  return value.number.trim() ? value : undefined;
}

export default function CreateTaskPage() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const canManage = TASK_MANAGE_ROLES.includes(session?.user?.role ?? "");
  const selfEmpId = session?.user?.username ?? "";

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [verticalOptions, setVerticalOptions] = useState<string[]>([]);
  const [subVerticalOptions, setSubVerticalOptions] = useState<string[]>([]);

  const [description, setDescription] = useState("");
  const [endDateTime, setEndDateTime] = useState("");
  const [taskType, setTaskType] = useState(""); // Internal | Project
  const [taskVertical, setTaskVertical] = useState("");
  const [subTaskType, setSubTaskType] = useState(""); // saved as the task's Sub-vertical
  const [assignedToEmpIds, setAssignedToEmpIds] = useState<string[]>([]);
  const [workOrderNo, setWorkOrderNo] = useState<ReferenceValue>(EMPTY_REFERENCE);
  const [tenderNo, setTenderNo] = useState<ReferenceValue>(EMPTY_REFERENCE);
  const [descriptionError, setDescriptionError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState("");

  // Everyone can reach the Create Task page - only management roles get
  // to pick an assignee; everyone else's task is always self-assigned.
  useEffect(() => {
    if (!canManage) return;
    (async () => {
      try {
        const response = await fetch("/api/employee/search?limit=200&activeOnly=true", { cache: "no-store" });
        if (response.ok) setEmployees(normalizeEmployees(await response.json()));
      } catch {
        // Non-fatal - the assignee picker will just be empty.
      }
    })();
  }, [canManage]);

  // Verticals come from the GAAR master list.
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
    if (!taskVertical) {
      setSubVerticalOptions([]);
      return;
    }
    fetchMasterList(taskVertical).then((list) => {
      if (!cancelled) setSubVerticalOptions(list);
    });
    return () => {
      cancelled = true;
    };
  }, [taskVertical]);

  // The logged-in user's own entry. The employee search is scoped/limited, so
  // the user may not appear in it - always include them so their name shows
  // in the Assign To field after clicking "Self Task".
  const assigneeOptions = useMemo(() => {
    if (!selfEmpId || employees.some((employee) => employee.empId === selfEmpId)) return employees;
    return [
      { _id: session?.user?.id ?? selfEmpId, empId: selfEmpId, name: session?.user?.employeeName || selfEmpId },
      ...employees,
    ];
  }, [employees, selfEmpId, session?.user?.id, session?.user?.employeeName]);

  const isProject = taskType === "Project";
  const isSelfTask = assignedToEmpIds.length === 1 && assignedToEmpIds[0] === selfEmpId;

  // "Self Task": assign the task to the logged-in user (replaces any other
  // selection). Clicking again clears it.
  // Vertical and Sub-vertical do not apply to a self task, so they are cleared
  // and blocked while "Self Task" is selected.
  const handleSelfTask = () => {
    if (!selfEmpId) return;
    if (!isSelfTask) {
      setTaskVertical("");
      setSubTaskType("");
    }
    setAssignedToEmpIds(isSelfTask ? [] : [selfEmpId]);
  };

  // Assignee picker changes: picking only yourself in the list also counts as a
  // self task, so block (and clear) Vertical / Sub-vertical in that case too.
  const handleAssigneesChange = (nextEmpIds: string[]) => {
    if (nextEmpIds.length === 1 && nextEmpIds[0] === selfEmpId) {
      setTaskVertical("");
      setSubTaskType("");
    }
    setAssignedToEmpIds(nextEmpIds);
  };

  // Switching away from "Project" clears the Tender / Work-Order cards (they only
  // apply to projects). Vertical and Sub-Vertical are kept for every task type.
  const handleTaskTypeChange = (nextValue: string) => {
    setTaskType(nextValue);
    if (nextValue !== "Project") {
      setWorkOrderNo(EMPTY_REFERENCE);
      setTenderNo(EMPTY_REFERENCE);
    }
  };

  // Sub-verticals belong to a vertical, so changing it clears the sub-vertical.
  const handleTaskVerticalChange = (nextValue: string) => {
    setTaskVertical(nextValue);
    setSubTaskType("");
  };

  const handleSubmit = async () => {
    setServerError("");
    if (!description.trim()) {
      setDescriptionError(true);
      return;
    }
    if (isProject) {
      const incomplete = [
        { label: "Work-Order No", value: workOrderNo },
        { label: "Tender No", value: tenderNo },
      ].find(({ value }) => !value.number.trim() && (value.description.trim() || value.status.trim()));
      if (incomplete) {
        setServerError(`Enter the ${incomplete.label}, or clear its description and status.`);
        return;
      }
    }

    // The date-time picker gives "YYYY-MM-DDTHH:mm"; GAAR stores the end date
    // and end time as two separate fields.
    const [endDate, endTime] = endDateTime ? endDateTime.split("T") : [undefined, undefined];

    setLoading(true);
    try {
      const response = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          description,
          endDate: endDate || undefined,
          endTime: endTime || undefined,
          taskType,
          taskVertical: taskVertical.trim() || undefined,
          subTaskType: subTaskType.trim() || undefined,
          assignedToEmpIds: canManage ? assignedToEmpIds : [],
          workOrderNo: isProject ? cleanReference(workOrderNo) : undefined,
          tenderNo: isProject ? cleanReference(tenderNo) : undefined,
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
      <div className="space-y-3 px-0 pt-2 sm:pt-3 lg:pt-4 md:px-3 lg:px-4">
        <PageHeader title="Create Task" />
      </div>
    );
  }

  return (
    <div className="space-y-3 px-0 pt-2 sm:pt-3 lg:pt-4 md:px-3 lg:px-4">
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
              <Label>End Date &amp; Time</Label>
              <input
                type="datetime-local"
                value={endDateTime}
                onChange={(e) => setEndDateTime(e.target.value)}
                className="h-10 w-full rounded-md border bg-transparent px-3 text-sm"
              />
            </div>

            <div className="space-y-2">
              <Label>Task Type</Label>
              <select
                className="h-10 w-full rounded-md border bg-transparent px-3 text-sm"
                value={taskType}
                onChange={(e) => handleTaskTypeChange(e.target.value)}
              >
                <option value="">Select task type</option>
                {TASK_TYPE_OPTIONS.map((option) => (
                  <option key={option} value={option}>{option}</option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <Label>Vertical</Label>
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <SearchableSelect
                    options={verticalOptions}
                    value={taskVertical}
                    onChange={handleTaskVerticalChange}
                    placeholder="Search a vertical..."
                    disabled={isSelfTask}
                    disabledMessage={isSelfTask ? "Not applicable for a self task." : undefined}
                  />
                </div>
                {taskVertical && !isSelfTask && (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-10 w-10 shrink-0 text-muted-foreground hover:text-red-600"
                    title="Clear vertical"
                    aria-label="Clear vertical"
                    onClick={() => handleTaskVerticalChange("")}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <Label>Sub-vertical</Label>
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <SearchableSelect
                    options={subVerticalOptions}
                    value={subTaskType}
                    onChange={setSubTaskType}
                    placeholder="Search a sub-vertical..."
                    disabled={isSelfTask || !taskVertical}
                    disabledMessage={
                      isSelfTask ? "Not applicable for a self task." : !taskVertical ? "Select a vertical first." : undefined
                    }
                  />
                </div>
                {subTaskType && !isSelfTask && (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-10 w-10 shrink-0 text-muted-foreground hover:text-red-600"
                    title="Clear sub-vertical"
                    aria-label="Clear sub-vertical"
                    onClick={() => setSubTaskType("")}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <Label>Assign To</Label>
              {canManage && (
                <Button
                  type="button"
                  size="sm"
                  onClick={handleSelfTask}
                  disabled={!selfEmpId}
                  aria-pressed={isSelfTask}
                  className={`h-7 bg-blue-600 px-3 text-xs text-white hover:bg-blue-700 ${isSelfTask ? "ring-2 ring-blue-300 ring-offset-1" : ""}`}
                >
                  Self Task
                </Button>
              )}
            </div>
            {canManage ? (
              <>
                <EmployeeMultiSelect
                  employees={assigneeOptions}
                  selectedEmpIds={assignedToEmpIds}
                  onChange={handleAssigneesChange}
                  placeholder="Leave unassigned (status: New)"
                  showSelectedPreview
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

          {isProject && (
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
              <ReferenceDetailCard
                title="Work-Order Details"
                numberLabel="Work-Order No"
                tone="workOrder"
                value={workOrderNo}
                onChange={setWorkOrderNo}
              />
              <ReferenceDetailCard
                title="Tender Details"
                numberLabel="Tender No"
                tone="tender"
                value={tenderNo}
                onChange={setTenderNo}
              />
            </div>
          )}

          <div className="sticky bottom-0 z-30 flex justify-end gap-4 border-t border-gray-100 bg-white/95 py-3 pt-6 backdrop-blur">
            <Button
              variant="outline"
              onClick={() => router.push("/tasks")}
              className="bg-orange-700 text-white hover:bg-orange-500"
            >
              Cancel
            </Button>
            <Button variant="outline" onClick={handleSubmit} disabled={loading} className="bg-cyan-900 text-white hover:bg-cyan-700">
              {loading ? "Creating..." : "Create Task"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}