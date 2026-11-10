import { NextResponse } from "next/server";
import connectDB from "@/lib/mongoose";
import { randomUUID } from "crypto";
import { compressFundRequestDocument, DocumentCompressionError, MAX_SOURCE_BYTES } from "@/lib/fundRequestCompression";
import FundRequest from "@/models/FundRequest";
import FundRequestDocument from "@/models/FundRequestDocument";
import FundRequestDocumentFile from "@/models/FundRequestDocumentFile";
import { requireAuth } from "@/lib/apiGuard";
import { FR_DOCUMENT_UPLOAD_DIR } from "@/lib/uploadConfig";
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
    const requestNo = formData.get("requestNo");
    const invoiceNo = formData.get("invoiceNo");

    if (!file || typeof file.arrayBuffer !== "function" || !requestNo || typeof requestNo !== "string" || !/^[A-Za-z0-9_-]+$/.test(requestNo)) {
      return NextResponse.json(
        { message: "A valid file and requestNo are required" },
        { status: 400 },
      );
    }

    if (file.size > MAX_SOURCE_BYTES) return NextResponse.json({ message: "Choose a source file smaller than 20 MB." }, { status: 413 });
    const request = await FundRequest.exists({ frNo: requestNo, orgId: token.orgId });
    if (!request) return NextResponse.json({ message: "Fund request not found" }, { status: 404 });
    const bytes = await file.arrayBuffer();
    const result = await compressFundRequestDocument(Buffer.from(bytes), file.name);
    const buffer = result.buffer;

    const orgId = token.orgId;

    const timestamp = randomUUID();
    const originalName = result.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const storedName = `${timestamp}-${originalName}`;

    // 1) Save the file bytes in MongoDB. This is the source of truth: it works on
    //    any host (including read-only / ephemeral servers) and the document can be
    //    opened from production and localhost alike.
    await FundRequestDocumentFile.create({
      orgId,
      requestNo,
      storedName,
      contentType: result.type,
      data: buffer,
    });

    let doc;
    try {
      doc = await FundRequestDocument.create({
        requestNo,
        fileName: result.name,
        originalFileName: file.name,
        originalSize: file.size,
        fileSize: buffer.length,
        compressed: result.compressed,
        filePath: `/api/files/${orgId}/fund-requests/${requestNo}/${storedName}`,
        fileType: result.type,
        invoiceNo: typeof invoiceNo === "string" ? invoiceNo.trim() : "",
        uploadedBy: token.username,
        orgId,
      });
    } catch (error) {
      await FundRequestDocumentFile.deleteOne({ orgId, requestNo, storedName }).catch(() => {});
      throw error;
    }

    // 2) Keep a copy on disk as well (best effort only). A missing, read-only or
    //    full upload folder must never make the upload fail.
    try {
      const orgDir = FR_DOCUMENT_UPLOAD_DIR(orgId);
      const requestDir = path.join(/* turbopackIgnore: true */ orgDir, requestNo);
      if (!fs.existsSync(/* turbopackIgnore: true */ requestDir)) {
        fs.mkdirSync(/* turbopackIgnore: true */ requestDir, { recursive: true });
      }
      fs.writeFileSync(/* turbopackIgnore: true */ path.join(/* turbopackIgnore: true */ requestDir, storedName), buffer);
    } catch (diskError) {
      console.warn("Fund request document disk copy skipped:", diskError?.message || diskError);
    }

    return NextResponse.json(
      { message: "Document uploaded successfully", data: doc },
      { status: 201 },
    );
  } catch (err) {
    if (err instanceof DocumentCompressionError) return NextResponse.json({ message: err.message }, { status: err.status });
    console.error("Document upload error:", err);
    return NextResponse.json(
      { message: "Something went wrong!" },
      { status: 500 },
    );
  }
}