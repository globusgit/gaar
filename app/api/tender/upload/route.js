import { NextResponse } from "next/server";
import mongoose from "mongoose";
import connectDB from "@/lib/mongoose";
import { randomUUID } from "crypto";
import { compressFundRequestDocument, DocumentCompressionError, MAX_SOURCE_BYTES } from "@/lib/fundRequestCompression";
import TenderInfo from "@/models/TenderInfo";
import TenderDocument from "@/models/TenderDocument";
import { requireAuth } from "@/lib/apiGuard";
import { TENDER_DOCUMENT_UPLOAD_DIR } from "@/lib/uploadConfig";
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
    const tenderId = formData.get("tenderId");

    if (
      !file ||
      typeof file.arrayBuffer !== "function" ||
      !tenderId ||
      typeof tenderId !== "string" ||
      !mongoose.Types.ObjectId.isValid(tenderId)
    ) {
      return NextResponse.json(
        { message: "A valid file and tenderId are required" },
        { status: 400 },
      );
    }

    if (file.size > MAX_SOURCE_BYTES) {
      return NextResponse.json({ message: "Choose a source file smaller than 20 MB." }, { status: 413 });
    }

    const tender = await TenderInfo.findOne({ _id: tenderId, orgId: token.orgId }).select("tenderNo").lean();
    if (!tender) return NextResponse.json({ message: "Tender not found" }, { status: 404 });

    const bytes = await file.arrayBuffer();
    // Same compression pipeline as fund request / work order documents (max 500 KB saved).
    const result = await compressFundRequestDocument(Buffer.from(bytes), file.name);
    const buffer = result.buffer;

    const orgId = token.orgId;
    const orgDir = TENDER_DOCUMENT_UPLOAD_DIR(orgId);
    const tenderDir = path.join(/* turbopackIgnore: true */ orgDir, tenderId);

    if (!fs.existsSync(/* turbopackIgnore: true */ tenderDir)) {
      fs.mkdirSync(/* turbopackIgnore: true */ tenderDir, { recursive: true });
    }

    const uniquePrefix = randomUUID();
    const safeName = result.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const storedName = `${uniquePrefix}-${safeName}`;
    const filePath = path.join(/* turbopackIgnore: true */ tenderDir, storedName);

    fs.writeFileSync(/* turbopackIgnore: true */ filePath, buffer);

    let doc;
    try {
      doc = await TenderDocument.create({
        tenderId,
        tenderNo: tender.tenderNo || "",
        fileName: result.name,
        originalFileName: file.name,
        originalSize: file.size,
        fileSize: buffer.length,
        compressed: result.compressed,
        filePath: `/api/files/${orgId}/tenders/${tenderId}/${storedName}`,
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
    console.error("Tender document upload error:", err);
    return NextResponse.json({ message: "Something went wrong!" }, { status: 500 });
  }
}