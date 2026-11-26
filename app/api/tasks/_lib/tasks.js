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
 * Every identifier that can stand for the logged-in person on a task.
 *
 * Tasks remember people by a text ID (createdByEmpId / assignedByEmpId /
 * assignedToEmpIds) AND by their account _id (createdBy / assignedBy /
 * assignedTo). The text ID is the account's username, which is not always what
 * the session token carries: an admin can edit the employee (the linked account
 * is renamed to the Employee ID), accounts created from the Users page use the
 * phone number as username, and a session keeps the username it was issued
 * with. Matching on the token's username alone therefore made tasks that were
 * saved correctly disappear from that person's list.
 *
 * So the person is recognised by ALL of: the token's username, the account's
 * current username, and the linked employee's ID / phone (looked up the same way
 * the login does it) - plus the account _id (see taskVisibilityFilter).
 */
export async function getTaskIdentityKeys(identity) {
  const keys = new Set([identity.username].filter(Boolean).map(String));
  try {
    if (mongoose.isValidObjectId(identity.id)) {
      const account = await User.findOne({ _id: identity.id, orgId: identity.orgId })
        .select("username")
        .lean();
      if (account?.username) keys.add(String(account.username));
    }

    const known = [...keys];
    if (known.length) {
      const employee =
        (await Employee.findOne({ orgId: identity.orgId, empId: { $in: known } })
          .select("empId phone")
          .lean()) ||
        (await Employee.findOne({ orgId: identity.orgId, phone: { $in: known } })
          .select("empId phone")
          .lean());
      if (employee?.empId) keys.add(String(employee.empId).trim());
      if (employee?.phone) keys.add(String(employee.phone).trim());
    }
  } catch (error) {
    // Never block the task list because the extra lookup failed - fall back to
    // the username from the token.
    console.error("[TASKS] Could not resolve identity keys:", error);
  }
  return [...keys].filter(Boolean);
}

// Adds identity.taskKeys once per request (the token object is per request).
export async function withTaskKeys(identity) {
  if (!identity.taskKeys) identity.taskKeys = await getTaskIdentityKeys(identity);
  return identity;
}

function identityKeys(identity) {
  return identity.taskKeys?.length ? identity.taskKeys : [identity.username].filter(Boolean);
}

function sameAccount(value, identity) {
  return !!value && !!identity.id && String(value) === String(identity.id);
}

/** True when the person is one of the task's assignees. */
export function isTaskAssignee(task, identity) {
  const keys = identityKeys(identity);
  return (
    (task.assignedToEmpIds || []).some((empId) => keys.includes(empId)) ||
    (task.assignedTo || []).some((account) => sameAccount(account, identity))
  );
}

/**
 * Task isolation: a user can only see a task when they
 *   - created it,
 *   - assigned it to somebody, or
 *   - are one of the people it is assigned to.
 * So a task a director assigns is visible only to that director and the
 * assignee(s); tasks a person creates for themselves are visible only to them.
 * Returns an object that can be spread into a Mongo query ({} = no restriction).
 *
 * "The person" is matched by account _id and by every known ID (see
 * getTaskIdentityKeys) so a mismatch in the text ID can never hide a task.
 */
export function taskVisibilityFilter(identity) {
  if (TASK_UNRESTRICTED_ROLES.includes(identity.role)) return {};
  const keys = identityKeys(identity);
  const clauses = [
    { createdByEmpId: { $in: keys } },
    { assignedByEmpId: { $in: keys } },
    { assignedToEmpIds: { $in: keys } },
  ];
  if (mongoose.isValidObjectId(identity.id)) {
    const accountId = new mongoose.Types.ObjectId(String(identity.id));
    clauses.push({ createdBy: accountId }, { assignedBy: accountId }, { assignedTo: accountId });
  }
  return { $or: clauses };
}

export function canViewTask(task, identity) {
  if (TASK_UNRESTRICTED_ROLES.includes(identity.role)) return true;
  const keys = identityKeys(identity);
  return (
    keys.includes(task.createdByEmpId) ||
    keys.includes(task.assignedByEmpId) ||
    sameAccount(task.createdBy, identity) ||
    sameAccount(task.assignedBy, identity) ||
    isTaskAssignee(task, identity)
  );
}

export async function scopedTaskQuery(identity) {
  await withTaskKeys(identity);
  return { orgId: identity.orgId, ...taskVisibilityFilter(identity) };
}

export async function scopedTask(id, identity) {
  if (!mongoose.isValidObjectId(id)) throw new Error("Invalid task.");
  const task = await Task.findOne({ _id: id, orgId: identity.orgId });
  if (!task) throw new Error("Task not found.");
  await withTaskKeys(identity);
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
        ...(task.notes || []).map((note) => note.authorEmpId),
      ].filter(Boolean)),
    ),
  ];
  if (!empIds.length) return tasks;

  const [employees, users] = await Promise.all([
    Employee.find({ orgId, empId: { $in: empIds } }).select("empId name photo").lean(),
    User.find({ orgId, username: { $in: empIds } }).select("username employeeName photo").lean(),
  ]);
  const nameByEmpId = new Map();
  const photoByEmpId = new Map();
  users.forEach((user) => {
    nameByEmpId.set(user.username, user.employeeName);
    if (user.photo) photoByEmpId.set(user.username, user.photo);
  });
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
      notes: (task.notes || []).map((note) => ({
        ...note,
        authorPhoto: note.authorEmpId ? photoByEmpId.get(note.authorEmpId) || null : null,
      })),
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