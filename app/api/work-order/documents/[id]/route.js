// FILE PATH: gaar-production-main/app/api/work-order/documents/[id]/route.js
// (Replace/create this file with the full code below; remove this header line)

import { NextResponse } from "next/server";
import mongoose from "mongoose";
import connectDB from "@/lib/mongoose";
import WorkOrder from "@/models/WorkOrder";
import WorkOrderDocument from "@/models/WorkOrderDocument";
import { requireAuth } from "@/lib/apiGuard";
import fs from "fs";
import path from "path";
import { UPLOAD_DIR } from "@/lib/uploadConfig";

export async function DELETE(req, { params }) {
  try {
    await connectDB();

    const token = await requireAuth(req);
    if (token instanceof Response) return token;

    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ message: "Document not found" }, { status: 404 });
    }

    const doc = await WorkOrderDocument.findById(id);

    if (!doc) {
      return NextResponse.json({ message: "Document not found" }, { status: 404 });
    }

    if (doc.orgId !== token.orgId) {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    const workOrder = await WorkOrder.findOne({ _id: doc.workOrderId, orgId: token.orgId }).select("status").lean();
    if (workOrder?.status === "Completed") {
      return NextResponse.json({ message: "This work order is completed and cannot be edited." }, { status: 403 });
    }

    const relativeFilePath = doc.filePath.replace(/^\/(api\/files|uploads)\//, "");
    const resolvedFilePath = path.resolve(/* turbopackIgnore: true */ UPLOAD_DIR, relativeFilePath);
    if (
      resolvedFilePath.startsWith(path.resolve(/* turbopackIgnore: true */ UPLOAD_DIR)) &&
      fs.existsSync(/* turbopackIgnore: true */ resolvedFilePath)
    ) {
      fs.unlinkSync(/* turbopackIgnore: true */ resolvedFilePath);
    }

    await WorkOrderDocument.findByIdAndDelete(id);

    return NextResponse.json({ message: "Document deleted successfully" }, { status: 200 });
  } catch (err) {
    console.error("Work order document delete error:", err);
    return NextResponse.json({ message: "Something went wrong!" }, { status: 500 });
  }
}