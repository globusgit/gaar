import { connectDB } from "@/lib/mongoose";
import Task from "@/models/Task";
import { requireAuth, requireOrgScope } from "@/lib/apiGuard";
import { scopedTaskQuery } from "../_lib/tasks";

export async function GET(request) {
  try {
    await connectDB();
    const token = await requireAuth(request);
    if (token instanceof Response) return token;

    const scope = await requireOrgScope(request, null, token.orgId);
    if (scope instanceof Response) return scope;

    const identity = token;
    const { searchParams } = new URL(request.url);
    const taskSources = searchParams.getAll("taskSource").map((value) => value.trim()).filter(Boolean);
    const taskVertical = searchParams.get("taskVertical")?.trim() || "";
    const taskType = searchParams.get("taskType")?.trim() || "";

    const baseQuery = await scopedTaskQuery(identity);

    const verticalQuery = { ...baseQuery, taskSource: taskSources[0] };
    const typeQuery = {
      ...baseQuery,
      ...(taskSources.length ? { taskSource: { $in: taskSources } } : {}),
      ...(taskVertical ? { taskVertical } : {}),
    };
    const subTypeQuery = { ...typeQuery, ...(taskType ? { taskType } : {}) };

    const [taskSourceOptions, taskVerticalOptions, taskTypeOptions, subTaskTypeOptions] = await Promise.all([
      Task.distinct("taskSource", baseQuery),
      taskSources.length === 1 ? Task.distinct("taskVertical", verticalQuery) : Promise.resolve([]),
      taskSources.length ? Task.distinct("taskType", typeQuery) : Promise.resolve([]),
      taskType ? Task.distinct("subTaskType", subTypeQuery) : Promise.resolve([]),
    ]);

    const clean = (values) => values.filter(Boolean).sort((a, b) => a.localeCompare(b));

    return Response.json({
      taskSources: clean(taskSourceOptions),
      taskVerticals: clean(taskVerticalOptions),
      taskTypes: clean(taskTypeOptions),
      subTaskTypes: clean(subTaskTypeOptions),
    });
  } catch (error) {
    console.error("Task filters error:", error);
    return Response.json({ message: "Unable to load task filter options." }, { status: 500 });
  }
}
