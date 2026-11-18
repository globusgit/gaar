import { connectDB } from "@/lib/mongoose";
import Task, { TASK_SOURCES } from "@/models/Task";
import User from "@/models/User";
import { logActivity } from "@/lib/activityLog";
import { requireAuth, requireOrgScope } from "@/lib/apiGuard";
import {
  TASK_MANAGE_ROLES,
  nextTaskId,
  isTaskAssignee,
  normalizeReference,
  notifyTaskAssignment,
  scopedTaskQuery,
  withEmployeeNames,
} from "./_lib/tasks";
import { emailTaskAssigned } from "@/lib/email";

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function GET(request) {
  try {
    await connectDB();
    const token = await requireAuth(request);
    if (token instanceof Response) return token;

    const scope = await requireOrgScope(request, null, token.orgId);
    if (scope instanceof Response) return scope;

    const identity = token;
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get("page")) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit")) || 10));
    const status = searchParams.get("status")?.trim() || "";
    const search = searchParams.get("search")?.trim() || "";

    const taskSources = searchParams.getAll("taskSource").map((value) => value.trim()).filter(Boolean);
    const taskVertical = searchParams.get("taskVertical")?.trim() || "";
    const taskType = searchParams.get("taskType")?.trim() || "";
    const subTaskType = searchParams.get("subTaskType")?.trim() || "";

    const projectNoSearch = searchParams.get("projectNo")?.trim() || "";
    const workOrderNoSearch = searchParams.get("workOrderNo")?.trim() || "";
    const tenderNoSearch = searchParams.get("tenderNo")?.trim() || "";

    const query = await scopedTaskQuery(identity);

    if (status) query.status = status;
    if (taskSources.length) query.taskSource = { $in: taskSources };
    if (taskVertical) query.taskVertical = taskVertical;
    if (taskType) query.taskType = taskType;
    if (subTaskType) query.subTaskType = subTaskType;
    if (projectNoSearch) query["projectNo.number"] = new RegExp(escapeRegex(projectNoSearch), "i");
    if (workOrderNoSearch) query["workOrderNo.number"] = new RegExp(escapeRegex(workOrderNoSearch), "i");
    if (tenderNoSearch) query["tenderNo.number"] = new RegExp(escapeRegex(tenderNoSearch), "i");
    if (search) {
      const pattern = new RegExp(escapeRegex(search), "i");
      const searchClause = [
        { taskId: pattern },
        { description: pattern },
        { taskType: pattern },
        { subTaskType: pattern },
        { taskSource: pattern },
        { taskVertical: pattern },
        { "projectNo.number": pattern },
        { "workOrderNo.number": pattern },
        { "tenderNo.number": pattern },
      ];
      query.$and = [...(query.$or ? [{ $or: query.$or }] : []), { $or: searchClause }];
      delete query.$or;
    }

    const [tasks, total] = await Promise.all([
      Task.find(query).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Task.countDocuments(query),
    ]);

    const namedTasks = await withEmployeeNames(identity.orgId, tasks);

    return Response.json({
      // isAssignedToMe lets the page offer "Start Working" / status changes
      // without comparing IDs in the browser.
      tasks: namedTasks.map((task) => ({ ...task, isAssignedToMe: isTaskAssignee(task, identity) })),
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      canManage: TASK_MANAGE_ROLES.includes(identity.role),
    });
  } catch (error) {
    console.error("Tasks list error:", error);
    return Response.json({ message: "Unable to load tasks." }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    await connectDB();
    const token = await requireAuth(request);
    if (token instanceof Response) return token;

    const scope = await requireOrgScope(request, null, token.orgId);
    if (scope instanceof Response) return scope;

    const identity = token;
    const canManage = TASK_MANAGE_ROLES.includes(identity.role);
    const body = await request.json();
    const description = String(body.description || "").trim();
    if (!description) return Response.json({ message: "Task description is required." }, { status: 400 });

    // Task Type is "Internal" or "Project". Both are also valid Task Sources, so
    // the matching Task Source is stored too - this keeps the Tasks list's
    // Task Source filter working for tasks created from the new form.
    const taskType = String(body.taskType || "").trim() || undefined;
    const taskSource = ["Internal", "Project"].includes(taskType)
      ? taskType
      : TASK_SOURCES.includes(body.taskSource)
        ? body.taskSource
        : undefined;
    // Vertical is now captured for every task type (not only "Project").
    const taskVertical = String(body.taskVertical || "").trim() || undefined;

    let assignedToEmpIds = [...new Set((body.assignedToEmpIds || []).filter(Boolean))];
    if (!canManage) {
      assignedToEmpIds = [identity.username];
    }

    let assignees = [];
    if (assignedToEmpIds.length) {
      assignees = await User.find({ orgId: identity.orgId, username: { $in: assignedToEmpIds } }).lean();
      if (assignees.length !== assignedToEmpIds.length) {
        return Response.json({ message: "One or more selected assignees could not be found." }, { status: 400 });
      }
    }

    const now = new Date();
    const task = await Task.create({
      taskId: await nextTaskId(identity.orgId),
      description,
      taskSource,
      taskVertical,
      taskType,
      subTaskType: String(body.subTaskType || "").trim() || undefined,
      projectNo: normalizeReference(body.projectNo),
      workOrderNo: normalizeReference(body.workOrderNo),
      tenderNo: normalizeReference(body.tenderNo),
      ...(body.endDate ? { endDate: new Date(body.endDate) } : {}),
      ...(body.endTime ? { endTime: String(body.endTime).trim() } : {}),
      createdBy: identity.id,
      createdByEmpId: identity.username,
      ...(assignees.length
        ? {
            status: "Assigned",
            assignedTo: assignees.map((assignee) => assignee._id),
            assignedToEmpIds: assignees.map((assignee) => assignee.username),
            assignedBy: identity.id,
            assignedByEmpId: identity.username,
            assignedAt: now,
          }
        : {}),
      orgId: identity.orgId,
    });

    const appUrl = process.env.NEXT_PUBLIC_API_BASE_URL || new URL(request.url).origin;

    for (const assignee of assignees) {
      if (assignee.username === identity.username) continue;
      await notifyTaskAssignment(
        identity.orgId,
        assignee.username,
        "New task assigned",
        `${task.taskId} was assigned to you: ${description.slice(0, 120)}`,
      );
    }

    if (assignees.length > 0) {
      await emailTaskAssigned({
        orgId: identity.orgId,
        task: {
          taskId: task.taskId,
          description: task.description,
          status: task.status,
          assignedAt: task.assignedAt ? task.assignedAt.toISOString() : null,
          endDate: task.endDate ? task.endDate.toISOString() : null,
          endTime: task.endTime || null,
          taskSource: task.taskSource || null,
          taskType: task.taskType || null,
          subTaskType: task.subTaskType || null,
          assignedToEmpIds: assignees.map((a) => a.username),
        },
        assignedBy: identity.username,
        appUrl,
      });
    }

    await logActivity({
      activity: "Task Created",
      description: `Task ${task.taskId} was created`,
      entity: "Task",
      entityId: task._id.toString(),
      orgId: identity.orgId,
      req: request,
    });

    return Response.json({ message: "Task created successfully.", data: task }, { status: 201 });
  } catch (error) {
    console.error("Task create error:", error);
    return Response.json({ message: "Unable to create task." }, { status: 500 });
  }
}