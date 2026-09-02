import { WorkOrder } from "@/types/WorkOrder";

export function WorkOrderPreview({ workOrder }: { workOrder: WorkOrder }) {
  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="border-b pb-3 mb-3">
        <h3 className="font-bold text-lg text-cyan-900">{workOrder.woNo}</h3>

        <p className="text-sm text-muted-foreground">
          {workOrder.client || "-"}
        </p>
      </div>

      {/* Description */}
      <div>
        <div className="text-muted-foreground text-xs mb-1">
          Tender Description
        </div>
        <p className="text-sm text-slate-600">
          {workOrder.tenderDesc || "-"}
        </p>
      </div>

      {/* Details */}
      <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
        <div>
          <div className="text-muted-foreground">WO Title</div>
          <div className="font-medium">{workOrder.woTitle || "-"}</div>
        </div>

        <div>
          <div className="text-muted-foreground">Tender No</div>
          <div className="font-medium">{workOrder.tenderNo || "-"}</div>
        </div>

        <div>
          <div className="text-muted-foreground">Status</div>
          <div className="font-medium">{workOrder.status || "-"}</div>
        </div>

        <div>
          <div className="text-muted-foreground">WO Type</div>
          <div className="font-medium">{workOrder.woType || "-"}</div>
        </div>

        <div>
          <div className="text-muted-foreground">WO Value</div>
          <div className="font-semibold text-green-600">
            ₹{Number(workOrder.woValue || 0).toLocaleString("en-IN")}
          </div>
        </div>

        <div>
          <div className="text-muted-foreground">BG Amount</div>
          <div className="font-medium">
            ₹{Number(workOrder.bgAmount || 0).toLocaleString("en-IN")}
          </div>
        </div>

        <div>
          <div className="text-muted-foreground">Vertical</div>
          <div className="font-medium">{workOrder.vertical || "-"}</div>
        </div>

        <div>
          <div className="text-muted-foreground">Sub Vertical</div>
          <div className="font-medium">{workOrder.subVertical || "-"}</div>
        </div>

        <div>
          <div className="text-muted-foreground">Country</div>
          <div className="font-medium">{workOrder.country || "-"}</div>
        </div>

        <div>
          <div className="text-muted-foreground">State</div>
          <div className="font-medium">{workOrder.state || "-"}</div>
        </div>

        <div>
          <div className="text-muted-foreground">Project Manager</div>
          <div className="font-medium">
            {workOrder.projectManager || "-"}
          </div>
        </div>

        <div>
          <div className="text-muted-foreground">SCM</div>
          <div className="font-medium">{workOrder.scm || "-"}</div>
        </div>

        <div>
          <div className="text-muted-foreground">WO Date</div>
          <div className="font-medium">
            {workOrder.woDate
              ? new Date(workOrder.woDate).toLocaleDateString("en-IN")
              : "-"}
          </div>
        </div>

        <div>
          <div className="text-muted-foreground">Project Completion</div>
          <div className="font-medium">
            {workOrder.projectCompletionDate
              ? new Date(
                  workOrder.projectCompletionDate,
                ).toLocaleDateString("en-IN")
              : "-"}
          </div>
        </div>

        <div>
          <div className="text-muted-foreground">Actual Start Date</div>
          <div className="font-medium">
            {workOrder.actualStartDate
              ? new Date(workOrder.actualStartDate).toLocaleDateString(
                  "en-IN",
                )
              : "-"}
          </div>
        </div>

        <div>
          <div className="text-muted-foreground">Actual End Date</div>
          <div className="font-medium">
            {workOrder.actualEndDate
              ? new Date(workOrder.actualEndDate).toLocaleDateString("en-IN")
              : "-"}
          </div>
        </div>

        <div>
          <div className="text-muted-foreground">BG Maturity Date</div>
          <div className="font-medium">
            {workOrder.bgMaturityDate
              ? new Date(workOrder.bgMaturityDate).toLocaleDateString(
                  "en-IN",
                )
              : "-"}
          </div>
        </div>

        <div>
          <div className="text-muted-foreground">BG Received Status</div>
          <div className="font-medium">
            {workOrder.bgReceivedStatus || "-"}
          </div>
        </div>
      </div>
    </div>
  );
}