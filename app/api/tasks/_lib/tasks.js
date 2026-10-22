import mongoose from "mongoose";
import Counter from "@/models/Counter";
import Task from "@/models/Task";
import Employee from "@/models/Employee";
import User from "@/models/User";
import { notifyUser } from "@/lib/notification";
import { requireAuth, requireOrgScope } from "@/lib/apiGuard";

export const TASK_MANAGE_ROLES = ["ADMIN", "DIRECTOR", "MANAGER", "HR"];

// Roles that can see every task of their organization. Everybody else - including
// ADMIN / DIRECTOR / MANAGER / HR - only sees the tasks they are personally
// involved in (see taskVisibilityFilter below).
export const TASK_UNRESTRICTED_ROLES = ["SYS_ADMIN"];

/**
 * Task isolation: a user can only see a task when they
 *   - created it,
 *   - assigned it to somebody, or
 *   - are one of the people it is assigned to.
 * So a task a director assigns is visible only to that director and the
 * assignee(s); tasks a person creates for themselves are visible only to them.
 * Returns an object that can be spread into a Mongo query ({} = no restriction).
 */
export function taskVisibilityFilter(identity) {
  if (TASK_UNRESTRICTED_ROLES.includes(identity.role)) return {};
  return {
    $or: [
      { createdByEmpId: identity.username },
      { assignedByEmpId: identity.username },
      { assignedToEmpIds: identity.username },
    ],
  };
}

export function canViewTask(task, identity) {
  if (TASK_UNRESTRICTED_ROLES.includes(identity.role)) return true;
  return (
    task.createdByEmpId === identity.username ||
    task.assignedByEmpId === identity.username ||
    (task.assignedToEmpIds || []).includes(identity.username)
  );
}

export async function scopedTaskQuery(identity) {
  return { orgId: identity.orgId, ...taskVisibilityFilter(identity) };
}

export async function scopedTask(id, identity) {
  if (!mongoose.isValidObjectId(id)) throw new Error("Invalid task.");
  const task = await Task.findOne({ _id: id, orgId: identity.orgId });
  if (!task) throw new Error("Task not found.");
  if (canViewTask(task, identity)) return task;
  throw new Error("You are not allowed to access this task.");
}

export async function resolveEmployeeName(orgId, empId) {
  const [employee, user] = await Promise.all([
    Employee.findOne({ orgId, empId }).select("name").lean(),
    User.findOne({ orgId, username: empId }).select("employeeName").lean(),
  ]);
  return employee?.name || user?.employeeName || empId;
}

export async function nextTaskId(orgId) {
  const counter = await Counter.findOneAndUpdate(
    { orgId, name: "task" },
    { $inc: { seq: 1 } },
    { upsert: true, new: true },
  );
  return `TSK-${String(counter.seq).padStart(5, "0")}`;
}

export async function withEmployeeNames(orgId, tasks) {
  const empIds = [
    ...new Set(
      tasks.flatMap((task) => [
        task.createdByEmpId,
        ...(task.assignedToEmpIds || []),
        task.assignedByEmpId,
      ].filter(Boolean)),
    ),
  ];
  if (!empIds.length) return tasks;

  const [employees, users] = await Promise.all([
    Employee.find({ orgId, empId: { $in: empIds } }).select("empId name photo").lean(),
    User.find({ orgId, username: { $in: empIds } }).select("username employeeName").lean(),
  ]);
  const nameByEmpId = new Map();
  const photoByEmpId = new Map();
  users.forEach((user) => nameByEmpId.set(user.username, user.employeeName));
  employees.forEach((employee) => {
    nameByEmpId.set(employee.empId, employee.name);
    if (employee.photo) photoByEmpId.set(employee.empId, employee.photo);
  });

  return tasks.map((task) => {
    const assignedToEmpIds = task.assignedToEmpIds || [];
    return {
      ...task,
      createdByName: nameByEmpId.get(task.createdByEmpId) || task.createdByEmpId,
      createdByPhoto: photoByEmpId.get(task.createdByEmpId) || null,
      assignedToNames: assignedToEmpIds.map((empId) => ({
        empId,
        name: nameByEmpId.get(empId) || empId,
        photo: photoByEmpId.get(empId) || null,
      })),
      assignedByName: task.assignedByEmpId ? nameByEmpId.get(task.assignedByEmpId) || task.assignedByEmpId : null,
      assignedByPhoto: task.assignedByEmpId ? photoByEmpId.get(task.assignedByEmpId) || null : null,
    };
  });
}

export async function notifyTaskAssignment(orgId, recipientUsername, title, message) {
  try {
    const recipientUser = await User.findOne({ orgId, username: recipientUsername }).lean();
    if (!recipientUser) return;
    await notifyUser(recipientUser._id.toString(), orgId, title, message, "info");
  } catch (error) {
    console.error("[TASKS] Notification failed:", error);
  }
}

export function normalizeReference(input) {
  const number = String(input?.number || "").trim();
  if (!number) return undefined;
  return {
    number,
    description: String(input?.description || "").trim() || undefined,
    vertical: String(input?.vertical || "").trim() || undefined,
    subVertical: String(input?.subVertical || "").trim() || undefined,
    status: String(input?.status || "").trim() || undefined,
    state: String(input?.state || "").trim() || undefined,
  };
}