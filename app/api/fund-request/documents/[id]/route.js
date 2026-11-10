import { NextResponse } from "next/server";
import connectDB from "@/lib/mongoose";
import FundRequestDocument from "@/models/FundRequestDocument";
import FundRequestDocumentFile from "@/models/FundRequestDocumentFile";
import { requireAuth } from "@/lib/apiGuard";
import fs from "fs";
import path from "path";
import { UPLOAD_DIR } from "@/lib/uploadConfig";

export async function PATCH(req, { params }) {
  try {
    await connectDB();

    const token = await requireAuth(req);
    if (token instanceof Response) return token;

    const { id } = await params;
    const body = await req.json();
    const invoiceNo = typeof body?.invoiceNo === "string" ? body.invoiceNo.trim() : "";

    const doc = await FundRequestDocument.findById(id);

    if (!doc) {
      return NextResponse.json(
        { message: "Document not found" },
        { status: 404 },
      );
    }

    if (doc.orgId !== token.orgId) {
      return NextResponse.json(
        { message: "Forbidden" },
        { status: 403 },
      );
    }

    doc.invoiceNo = invoiceNo;
    await doc.save();

    return NextResponse.json(
      { message: "Invoice No. updated successfully", data: doc },
      { status: 200 },
    );
  } catch (err) {
    console.error("Document invoiceNo update error:", err);
    return NextResponse.json(
      { message: "Something went wrong!" },
      { status: 500 },
    );
  }
}

export async function DELETE(req, { params }) {
  try {
    await connectDB();

    const token = await requireAuth(req);
    if (token instanceof Response) return token;

    const { id } = await params;

    const doc = await FundRequestDocument.findById(id);

    if (!doc) {
      return NextResponse.json(
        { message: "Document not found" },
        { status: 404 },
      );
    }

    if (doc.orgId !== token.orgId) {
      return NextResponse.json(
        { message: "Forbidden" },
        { status: 403 },
      );
    }

    const relativeFilePath = doc.filePath.replace(/^\/(api\/files|uploads)\//, "");
    const resolvedFilePath = path.resolve(/* turbopackIgnore: true */ UPLOAD_DIR, relativeFilePath);
    try {
      if (resolvedFilePath.startsWith(path.resolve(/* turbopackIgnore: true */ UPLOAD_DIR)) && fs.existsSync(/* turbopackIgnore: true */ resolvedFilePath)) {
        fs.unlinkSync(/* turbopackIgnore: true */ resolvedFilePath);
      }
    } catch (diskError) {
      // A read-only / missing upload folder must not block deleting the record.
      console.warn("Fund request document disk delete skipped:", diskError?.message || diskError);
    }

    // Remove the copy stored in MongoDB too
    await FundRequestDocumentFile.deleteOne({
      orgId: doc.orgId,
      requestNo: doc.requestNo,
      storedName: relativeFilePath.split("/").pop(),
    });

    await FundRequestDocument.findByIdAndDelete(id);

    return NextResponse.json(
      { message: "Document deleted successfully" },
      { status: 200 },
    );
  } catch (err) {
    console.error("Document delete error:", err);
    return NextResponse.json(
      { message: "Something went wrong!" },
      { status: 500 },
    );
  }
}