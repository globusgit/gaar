// FILE PATH: gaar-production-main/app/api/work-order/upload/route.js
// (Replace/create this file with the full code below; remove this header line)

import { NextResponse } from "next/server";
import mongoose from "mongoose";
import connectDB from "@/lib/mongoose";
import { randomUUID } from "crypto";
import { compressFundRequestDocument, DocumentCompressionError, MAX_SOURCE_BYTES } from "@/lib/fundRequestCompression";
import WorkOrder from "@/models/WorkOrder";
import WorkOrderDocument from "@/models/WorkOrderDocument";
import { requireAuth } from "@/lib/apiGuard";
import { WO_DOCUMENT_UPLOAD_DIR } from "@/lib/uploadConfig";
import fs from "fs";
import path from "path";

export const runtime = "nodejs";

export async function POST(req) {
  try {
    await connectDB();

    const token = await requireAuth(req);
    if (token instanceof Response) return token;

    const formData = await req.formData();

    const file = formData.get("file");
    const workOrderId = formData.get("workOrderId");

    if (
      !file ||
      typeof file.arrayBuffer !== "function" ||
      !workOrderId ||
      typeof workOrderId !== "string" ||
      !mongoose.Types.ObjectId.isValid(workOrderId)
    ) {
      return NextResponse.json(
        { message: "A valid file and workOrderId are required" },
        { status: 400 },
      );
    }

    if (file.size > MAX_SOURCE_BYTES) {
      return NextResponse.json({ message: "Choose a source file smaller than 20 MB." }, { status: 413 });
    }

    const workOrder = await WorkOrder.findOne({ _id: workOrderId, orgId: token.orgId }).select("woNo status").lean();
    if (!workOrder) return NextResponse.json({ message: "Work order not found" }, { status: 404 });
    if (workOrder.status === "Completed") {
      return NextResponse.json({ message: "This work order is completed and cannot be edited." }, { status: 403 });
    }

    const bytes = await file.arrayBuffer();
    // Same compression pipeline as fund request documents (max 500 KB saved).
    const result = await compressFundRequestDocument(Buffer.from(bytes), file.name);
    const buffer = result.buffer;

    const orgId = token.orgId;
    const orgDir = WO_DOCUMENT_UPLOAD_DIR(orgId);
    const workOrderDir = path.join(/* turbopackIgnore: true */ orgDir, workOrderId);

    if (!fs.existsSync(/* turbopackIgnore: true */ workOrderDir)) {
      fs.mkdirSync(/* turbopackIgnore: true */ workOrderDir, { recursive: true });
    }

    const uniquePrefix = randomUUID();
    const safeName = result.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const storedName = `${uniquePrefix}-${safeName}`;
    const filePath = path.join(/* turbopackIgnore: true */ workOrderDir, storedName);

    fs.writeFileSync(/* turbopackIgnore: true */ filePath, buffer);

    let doc;
    try {
      doc = await WorkOrderDocument.create({
        workOrderId,
        woNo: workOrder.woNo || "",
        fileName: result.name,
        originalFileName: file.name,
        originalSize: file.size,
        fileSize: buffer.length,
        compressed: result.compressed,
        filePath: `/api/files/${orgId}/work-orders/${workOrderId}/${storedName}`,
        fileType: result.type,
        uploadedBy: token.username,
        orgId,
      });
    } catch (error) {
      fs.unlinkSync(/* turbopackIgnore: true */ filePath);
      throw error;
    }

    return NextResponse.json(
      { message: "Document uploaded successfully", data: doc },
      { status: 201 },
    );
  } catch (err) {
    if (err instanceof DocumentCompressionError) {
      return NextResponse.json({ message: err.message }, { status: err.status });
    }
    console.error("Work order document upload error:", err);
    return NextResponse.json({ message: "Something went wrong!" }, { status: 500 });
  }
}