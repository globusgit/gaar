import { connectDB } from "@/lib/mongoose";
import { TASK_STATUSES } from "@/models/Task";
import User from "@/models/User";
import { logActivity } from "@/lib/activityLog";
import { requireAuth, requireOrgScope } from "@/lib/apiGuard";
import {
  TASK_MANAGE_ROLES,
  isTaskAssignee,
  normalizeReference,
  notifyTaskAssignment,
  scopedTask,
  withEmployeeNames,
} from "../_lib/tasks";
import { emailTaskAssigned, emailTaskStatusUpdated } from "@/lib/email";

const EMPLOYEE_WORK_STATUSES = ["In Progress", "Done", "Suspended", "Rejected"];

export async function GET(_request, { params }) {
  try {
    await connectDB();
    const token = await requireAuth(_request);
    if (token instanceof Response) return token;

    const scope = await requireOrgScope(_request, null, token.orgId);
    if (scope instanceof Response) return scope;

    const identity = token;
    const { id } = await params;
    const task = await scopedTask(id, identity);
    const [enriched] = await withEmployeeNames(identity.orgId, [task.toObject()]);
    return Response.json({
      ...enriched,
      canManage: TASK_MANAGE_ROLES.includes(identity.role),
      isAssignedToMe: isTaskAssignee(enriched, identity),
    });
  } catch (error) {
    console.error("Task detail error:", error);
    return Response.json({ message: "Unable to load task." }, { status: 500 });
  }
}

export async function PUT(request, { params }) {
  try {
    await connectDB();
    const token = await requireAuth(request);
    if (token instanceof Response) return token;

    const scope = await requireOrgScope(request, null, token.orgId);
    if (scope instanceof Response) return scope;

    const identity = token;
    const { id } = await params;
    const body = await request.json();
    const task = await scopedTask(id, identity);
    const action = body.action;

    if (action === "assign") {
      if (!TASK_MANAGE_ROLES.includes(identity.role)) {
        return Response.json({ message: "You are not allowed to assign tasks." }, { status: 403 });
      }
      if (task.status !== "New") return Response.json({ message: "Only unassigned tasks can be assigned." }, { status: 409 });
      const assignee = await User.findOne({ orgId: identity.orgId, username: body.assignedToEmpId }).lean();
      if (!assignee) return Response.json({ message: "Selected assignee could not be found." }, { status: 400 });

      task.set({
        status: "Assigned",
        assignedTo: [assignee._id],
        assignedToEmpIds: [assignee.username],
        assignedBy: identity.id,
        assignedByEmpId: identity.username,
        assignedAt: new Date(),
      });
      await task.save();

      await notifyTaskAssignment(
        identity.orgId,
        assignee.username,
        "New task assigned",
        `${task.taskId} was assigned to you: ${task.description.slice(0, 120)}`,
      );

      await logActivity({
        activity: "Task Assigned",
        description: `Task ${task.taskId} was assigned to ${assignee.username}`,
        entity: "Task",
        entityId: task._id.toString(),
        orgId: identity.orgId,
        req: request,
      });

      const appUrl = process.env.NEXT_PUBLIC_API_BASE_URL || new URL(request.url).origin;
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
          assignedToEmpIds: [assignee.username],
        },
        assignedBy: identity.username,
        appUrl,
      });
    } else if (action === "start_working") {
      if (!isTaskAssignee(task, identity)) {
        return Response.json({ message: "Only an assigned employee can start working on this task." }, { status: 403 });
      }
      if (task.status !== "Assigned") return Response.json({ message: "This task has already been started." }, { status: 409 });
      task.status = "In Progress";
      await task.save();

      await logActivity({
        activity: "Task Started",
        description: `Task ${task.taskId} was started`,
        entity: "Task",
        entityId: task._id.toString(),
        orgId: identity.orgId,
        req: request,
      });
    } else if (action === "update_status") {
      if (!isTaskAssignee(task, identity)) {
        return Response.json({ message: "Only an assigned employee can update this task's status." }, { status: 403 });
      }
      // Assigned (not started yet) tasks can be started, suspended or rejected;
      // In Progress / Suspended tasks can move to any work status. Done and
      // Rejected tasks are closed.
      if (!["Assigned", "In Progress", "Suspended"].includes(task.status)) {
        return Response.json({ message: "This task is not currently in progress." }, { status: 409 });
      }
      const nextStatus = body.status;
      if (!EMPLOYEE_WORK_STATUSES.includes(nextStatus)) return Response.json({ message: "Invalid task status." }, { status: 400 });
      if (task.status === "Assigned" && nextStatus === "Done") {
        return Response.json({ message: "Start the task before marking it as done." }, { status: 409 });
      }
      task.status = nextStatus;
      if (nextStatus === "Done") {
        task.completedDate = new Date();
        task.closedAt = task.completedDate;
      } else if (nextStatus === "Rejected") {
        task.closedAt = new Date();
      }
      await task.save();

      await notifyTaskAssignment(
        identity.orgId,
        task.createdByEmpId,
        `Task ${nextStatus.toLowerCase()}`,
        `${task.taskId} is now ${nextStatus}.`,
      );

      const appUrl = process.env.NEXT_PUBLIC_API_BASE_URL || new URL(request.url).origin;
      await emailTaskStatusUpdated({
        orgId: identity.orgId,
        task: {
          taskId: task.taskId,
          description: task.description,
          status: nextStatus,
          assignedAt: task.assignedAt ? task.assignedAt.toISOString() : null,
          endDate: task.endDate ? task.endDate.toISOString() : null,
          endTime: task.endTime || null,
          taskSource: task.taskSource || null,
          taskType: task.taskType || null,
          subTaskType: task.subTaskType || null,
          createdByEmpId: task.createdByEmpId,
        },
        updatedBy: identity.username,
        appUrl,
      });

      await logActivity({
        activity: `Task ${nextStatus}`,
        description: `Task ${task.taskId} status changed to ${nextStatus}`,
        entity: "Task",
        entityId: task._id.toString(),
        orgId: identity.orgId,
        req: request,
      });
    } else {
      if (!TASK_MANAGE_ROLES.includes(identity.role)) {
        return Response.json({ message: "You are not allowed to edit this task." }, { status: 403 });
      }
      const nextStatus = body.status;
      if (nextStatus && !TASK_STATUSES.includes(nextStatus)) return Response.json({ message: "Invalid task status." }, { status: 400 });

      // Status the task had before this save - used below so that assigning an
      // employee (which moves New -> Assigned) is not undone by the status the
      // form sends back.
      const originalStatus = task.status;

      const updates = {
        projectNo: normalizeReference(body.projectNo),
        workOrderNo: normalizeReference(body.workOrderNo),
        tenderNo: normalizeReference(body.tenderNo),
        taskType: String(body.taskType || "").trim() || undefined,
        subTaskType: String(body.subTaskType || "").trim() || undefined,
        ...(body.endDate ? { endDate: new Date(body.endDate) } : {}),
        ...(body.endTime !== undefined ? { endTime: body.endTime ? String(body.endTime).trim() : undefined } : {}),
      };

      // Description is editable from the Edit Task page.
      if (body.description !== undefined) {
        const description = String(body.description || "").trim();
        if (!description) return Response.json({ message: "Task description is required." }, { status: 400 });
        updates.description = description;
      }

      // Vertical is editable for every task type.
      if (body.taskVertical !== undefined) {
        updates.taskVertical = String(body.taskVertical || "").trim() || undefined;
      }

      // Task Type "Internal" / "Project" is mirrored into Task Source (both are
      // valid Task Sources) so the Tasks list's Task Source filter keeps working.
      if (updates.taskType && ["Internal", "Project"].includes(updates.taskType)) {
        updates.taskSource = updates.taskType;
      }

      if (Array.isArray(body.assignedToEmpIds)) {
        const nextAssigneeIds = [...new Set(body.assignedToEmpIds.filter(Boolean))];
        const currentAssigneeIds = task.assignedToEmpIds || [];
        const changed =
          nextAssigneeIds.length !== currentAssigneeIds.length ||
          nextAssigneeIds.some((empId) => !currentAssigneeIds.includes(empId));

        if (changed) {
          let assignees = [];
          if (nextAssigneeIds.length) {
            assignees = await User.find({ orgId: identity.orgId, username: { $in: nextAssigneeIds } }).lean();
            if (assignees.length !== nextAssigneeIds.length) {
              return Response.json({ message: "One or more selected assignees could not be found." }, { status: 400 });
            }
          }
          updates.assignedTo = assignees.map((assignee) => assignee._id);
          updates.assignedToEmpIds = assignees.map((assignee) => assignee.username);
          updates.assignedBy = identity.id;
          updates.assignedByEmpId = identity.username;
          updates.assignedAt = assignees.length ? new Date() : undefined;

          if (assignees.length && task.status === "New") updates.status = "Assigned";
          if (!assignees.length) updates.status = "New";

          const newlyAdded = assignees.filter((assignee) => !currentAssigneeIds.includes(assignee.username));
          for (const assignee of newlyAdded) {
            await notifyTaskAssignment(
              identity.orgId,
              assignee.username,
              "New task assigned",
              `${task.taskId} was assigned to you: ${task.description.slice(0, 120)}`,
            );
          }
        }
      }

      task.set(updates);
      if (nextStatus && nextStatus !== originalStatus) {
        task.status = nextStatus;
        if (nextStatus === "Done") {
          task.completedDate = new Date();
          task.closedAt = task.completedDate;
        } else if (nextStatus === "Rejected") {
          task.closedAt = new Date();
          task.completedDate = undefined;
        } else {
          task.closedAt = undefined;
          task.completedDate = undefined;
        }
      }
      await task.save();

      await logActivity({
        activity: "Task Updated",
        description: `Task ${task.taskId} was updated`,
        entity: "Task",
        entityId: task._id.toString(),
        orgId: identity.orgId,
        req: request,
      });

      const appUrl = process.env.NEXT_PUBLIC_API_BASE_URL || new URL(request.url).origin;

      if (Array.isArray(body.assignedToEmpIds)) {
        const nextAssigneeIds = [...new Set(body.assignedToEmpIds.filter(Boolean))];
        const currentAssigneeIds = task.assignedToEmpIds || [];
        const changed =
          nextAssigneeIds.length !== currentAssigneeIds.length ||
          nextAssigneeIds.some((empId) => !currentAssigneeIds.includes(empId));

        if (changed) {
          let assignees = [];
          if (nextAssigneeIds.length) {
            assignees = await User.find({ orgId: identity.orgId, username: { $in: nextAssigneeIds } }).lean();
            if (assignees.length !== nextAssigneeIds.length) {
              return Response.json({ message: "One or more selected assignees could not be found." }, { status: 400 });
            }
          }
          const newAssignees = assignees.filter((assignee) => !currentAssigneeIds.includes(assignee.username));
          for (const assignee of newAssignees) {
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
                taskType: updates.taskType || task.taskType || null,
                subTaskType: updates.subTaskType || task.subTaskType || null,
                assignedToEmpIds: newAssignees.map((a) => a.username),
              },
              assignedBy: identity.username,
              appUrl,
            });
          }
        }
      }

      if (nextStatus && nextStatus !== task.status) {
        await emailTaskStatusUpdated({
          orgId: identity.orgId,
          task: {
            taskId: task.taskId,
            description: task.description,
            status: nextStatus,
            assignedAt: task.assignedAt ? task.assignedAt.toISOString() : null,
            endDate: task.endDate ? task.endDate.toISOString() : null,
            endTime: task.endTime || null,
            taskSource: task.taskSource || null,
            taskType: updates.taskType || task.taskType || null,
            subTaskType: updates.subTaskType || task.subTaskType || null,
            createdByEmpId: task.createdByEmpId,
          },
          updatedBy: identity.username,
          appUrl,
        });
      }
    }

    const [enriched] = await withEmployeeNames(identity.orgId, [task.toObject()]);
    return Response.json({ message: "Task updated successfully.", data: enriched });
  } catch (error) {
    console.error("Task update error:", error);
    return Response.json({ message: "Unable to update task." }, { status: 500 });
  }
}