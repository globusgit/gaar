import { connectDB } from "@/lib/mongoose";
import Employee from "@/models/Employee";
import Task from "@/models/Task";
import { requireAuth, requireOrgScope, hasModuleAccess } from "@/lib/apiGuard";
import { excludeInactiveEmployees } from "@/lib/activeEmployees";

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function taskSummary(task) {
  return {
    taskId: task.taskId,
    description: task.description,
    status: task.status,
    assignedAt: task.assignedAt || null,
    endDate: task.endDate || null,
    endTime: task.endTime || null,
  };
}

function bucketByStatus(tasks) {
  const bucket = {
    assigned: [],
    completed: [],
    pending: [],
    suspended: [],
    rejected: [],
  };

  for (const task of tasks) {
    const summary = taskSummary(task);
    bucket.assigned.push(summary);
    if (task.status === "Done") bucket.completed.push(summary);
    else if (task.status === "Suspended") bucket.suspended.push(summary);
    else if (task.status === "Rejected") bucket.rejected.push(summary);
    else bucket.pending.push(summary);
  }

  return bucket;
}

export async function GET(request) {
  try {
    await connectDB();
    const token = await requireAuth(request);
    if (token instanceof Response) return token;

    const scope = await requireOrgScope(request, null, token.orgId);
    if (scope instanceof Response) return scope;

    const identity = token;
    // Access is granted through the "task-dashboard" module (assigned only to
    // Director designations). Employees with the Director designation hold the
    // ADMIN role, so the role alone cannot be used to decide access here.
    if (
      identity.role !== "DIRECTOR" &&
      !hasModuleAccess(identity, "task-dashboard")
    ) {
      return Response.json({ message: "Forbidden" }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim() || "";

    const [allOrgTasks, myTasks, assignedToMeTasks] = await Promise.all([
      // Dashboard counts are intentionally organization-wide (not isolated).
      Task.find({
        orgId: identity.orgId,
        assignedToEmpIds: { $exists: true, $ne: [] },
      })
        .select("taskId description status assignedToEmpIds assignedAt endDate endTime")
        .lean(),
      Task.find({
        orgId: identity.orgId,
        assignedByEmpId: identity.username,
        assignedToEmpIds: { $exists: true, $ne: [] },
      })
        .select("taskId description status assignedToEmpIds assignedAt endDate endTime")
        .lean(),
      Task.find({
        orgId: identity.orgId,
        assignedToEmpIds: identity.username,
      })
        .select("taskId description status assignedToEmpIds assignedAt endDate endTime")
        .lean(),
    ]);

    const overallBucket = bucketByStatus(allOrgTasks);
    const myBucket = bucketByStatus(myTasks);
    const assignedToMeBucket = bucketByStatus(assignedToMeTasks);

    // Per-employee buckets, built from every task in the org.
    const byEmpId = new Map();
    for (const task of allOrgTasks) {
      const summary = taskSummary(task);
      for (const empId of task.assignedToEmpIds || []) {
        if (!byEmpId.has(empId)) byEmpId.set(empId, { assigned: [], completed: [], pending: [], suspended: [], rejected: [] });
        const bucket = byEmpId.get(empId);
        bucket.assigned.push(summary);
        if (task.status === "Done") bucket.completed.push(summary);
        else if (task.status === "Suspended") bucket.suspended.push(summary);
        else if (task.status === "Rejected") bucket.rejected.push(summary);
        else bucket.pending.push(summary);
      }
    }

    // All employees of the org (optionally filtered by the search box).
    const employeeQuery = { orgId: identity.orgId };
    if (search) {
      const pattern = new RegExp(escapeRegex(search), "i");
      employeeQuery.$or = [{ name: pattern }, { empId: pattern }];
    }

    // Inactive employees (Employee or User status "Inactive") are not listed.
    await excludeInactiveEmployees(employeeQuery, identity.orgId);

    const employees = await Employee.find(employeeQuery)
      .select("empId name photo")
      .sort({ name: 1 })
      .lean();

    const rows = employees.map((employee) => {
      const bucket = byEmpId.get(employee.empId) || { assigned: [], completed: [], pending: [], suspended: [], rejected: [] };
      return {
        empId: employee.empId,
        name: employee.name,
        photo: employee.photo || null,
        assignedCount: bucket.assigned.length,
        completedCount: bucket.completed.length,
        pendingCount: bucket.pending.length,
        suspendedCount: bucket.suspended.length,
        rejectedCount: bucket.rejected.length,
        assignedTasks: bucket.assigned,
        completedTasks: bucket.completed,
        pendingTasks: bucket.pending,
        suspendedTasks: bucket.suspended,
        rejectedTasks: bucket.rejected,
      };
    });

    return Response.json({
      rows,
      total: rows.length,
      stats: {
        overall: {
          total: allOrgTasks.length,
          completed: overallBucket.completed.length,
          pending: overallBucket.pending.length,
          suspended: overallBucket.suspended.length,
          rejected: overallBucket.rejected.length,
        },
        my: {
          total: myTasks.length,
          completed: myBucket.completed.length,
          pending: myBucket.pending.length,
          suspended: myBucket.suspended.length,
          rejected: myBucket.rejected.length,
        },
        assignedToMe: {
          total: assignedToMeTasks.length,
          completed: assignedToMeBucket.completed.length,
          pending: assignedToMeBucket.pending.length,
          suspended: assignedToMeBucket.suspended.length,
          rejected: assignedToMeBucket.rejected.length,
        },
      },
    });
  } catch (error) {
    console.error("Task dashboard error:", error);
    return Response.json({ message: "Unable to load the task dashboard." }, { status: 500 });
  }
}