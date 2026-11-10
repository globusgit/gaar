// FILE PATH: gaar-production-main/app/api/files/[...path]/route.js
// (Replace/create this file with the full code below; remove this header line)

import fs from "fs";
import path from "path";
import { UPLOAD_DIR } from "@/lib/uploadConfig";
import Employee from "@/models/Employee";
import User from "@/models/User";
import EmployeePhoto from "@/models/EmployeePhoto";
import FundRequestDocument from "@/models/FundRequestDocument";
import FundRequestDocumentFile from "@/models/FundRequestDocumentFile";
import connectDB from "@/lib/mongoose";
import { requireAuth } from "@/lib/apiGuard";

const MIME_TYPES = {
  zip: "application/zip",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  pdf: "application/pdf",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

export async function GET(req, context) {
  try {
    const token = await requireAuth(req);
    if (token instanceof Response) return token;

    const { path: fileParts } = await context.params;

    if (!fileParts || fileParts.length === 0) {
      return new Response("Invalid path", { status: 400 });
    }

    const decodedPath = fileParts.map((p) => decodeURIComponent(p));
    const isSystemAdmin = token.role === "SYS_ADMIN";
    let photoOrgId = null;
    // Set for fund request documents that are not in MongoDB yet (uploaded earlier,
    // only present on disk). They are copied into MongoDB when first opened.
    let fundRequestFile = null;

    if (decodedPath[0] === "employees") {
      const fileName = decodedPath[1];
      if (!fileName || decodedPath.length !== 2) {
        return new Response("Invalid path", { status: 400 });
      }

      if (fileName === "default-avatar.jpg") {
        return Response.redirect(new URL("/default-avatar.jpg", req.url), 307);
      }

      await connectDB();
      const photoScope = isSystemAdmin ? { photo: fileName } : { photo: fileName, orgId: token.orgId };
      const [employee, user] = await Promise.all([
        Employee.findOne(photoScope).select("orgId").lean(),
        User.findOne(photoScope).select("orgId").lean(),
      ]);

      if (!isSystemAdmin) {
        if (!employee && !user) return new Response("Forbidden", { status: 403 });
      }
      photoOrgId = String(employee?.orgId || user?.orgId || token.orgId);

      const storedPhoto = await EmployeePhoto.findOne({
        orgId: photoOrgId,
        fileName,
      }).select("+data contentType").lean();

      if (storedPhoto?.data) {
        // storedPhoto.data comes from a .lean() query, so for a Buffer-typed
        // schema field it arrives as a raw BSON Binary wrapper, not a plain
        // Buffer/Uint8Array. Passing that straight into `new Uint8Array()`
        // silently yields a 0-byte array (a "successful" but empty image).
        // Buffer.from(...) below unwraps whichever shape we actually got.
        const photoBytes = Buffer.isBuffer(storedPhoto.data)
          ? storedPhoto.data
          : Buffer.from(storedPhoto.data.buffer ?? storedPhoto.data);
        return new Response(new Uint8Array(photoBytes), {
          headers: {
            "Content-Type": storedPhoto.contentType,
            "Cache-Control": "private, max-age=3600",
          },
        });
      }
    } else if (decodedPath[1] === "fund-requests" || decodedPath[1] === "work-orders") {
      if (!isSystemAdmin && decodedPath[0] !== token.orgId) {
        return new Response("Forbidden", { status: 403 });
      }

      // Fund request documents are kept in MongoDB, so they open on every
      // environment even when the local upload folder does not have the file.
      if (decodedPath[1] === "fund-requests" && decodedPath.length === 4) {
        await connectDB();
        const [frOrgId, , frRequestNo, frStoredName] = decodedPath;
        const storedDoc = await FundRequestDocumentFile.findOne({
          orgId: frOrgId,
          requestNo: frRequestNo,
          storedName: frStoredName,
        })
          .select("+data contentType")
          .lean();

        if (storedDoc?.data) {
          // .lean() returns a BSON Binary wrapper for Buffer fields; unwrap it
          // (see the employee photo note above) so we never send an empty file.
          const docBytes = Buffer.isBuffer(storedDoc.data)
            ? storedDoc.data
            : Buffer.from(storedDoc.data.buffer ?? storedDoc.data);
          return new Response(new Uint8Array(docBytes), {
            headers: {
              "Content-Type": storedDoc.contentType || "application/octet-stream",
              "Cache-Control": "private, no-store",
            },
          });
        }
        fundRequestFile = { orgId: frOrgId, requestNo: frRequestNo, storedName: frStoredName };
      }
    } else {
      return new Response("Forbidden", { status: 403 });
    }

    const filePath = path.join(/* turbopackIgnore: true */ UPLOAD_DIR, ...decodedPath);
    const resolvedPath = path.resolve(/* turbopackIgnore: true */ filePath);

    if (!resolvedPath.startsWith(path.resolve(/* turbopackIgnore: true */ UPLOAD_DIR))) {
      return new Response("Forbidden", { status: 403 });
    }

    if (!fs.existsSync(/* turbopackIgnore: true */ resolvedPath)) {
      return new Response("File not found", { status: 404 });
    }

    const fileBuffer = fs.readFileSync(/* turbopackIgnore: true */ resolvedPath);

    const fileName = decodedPath[decodedPath.length - 1];

    const ext = fileName.split(".").pop()?.toLowerCase();

    if (decodedPath[0] === "employees" && photoOrgId) {
      await EmployeePhoto.findOneAndUpdate(
        { orgId: photoOrgId, fileName },
        {
          $set: {
            contentType: MIME_TYPES[ext] || "application/octet-stream",
            data: fileBuffer,
          },
        },
        { upsert: true },
      );
    }

    let contentType = MIME_TYPES[ext] || "application/octet-stream";

    if (fundRequestFile) {
      // Prefer the type saved with the document record; then make the file durable
      // by copying it into MongoDB so it opens from every environment from now on.
      try {
        const original = await FundRequestDocument.findOne({
          orgId: fundRequestFile.orgId,
          requestNo: fundRequestFile.requestNo,
          filePath: { $in: [`/api/files/${decodedPath.join("/")}`, `/uploads/${decodedPath.join("/")}`] },
        })
          .select("fileType")
          .lean();
        if (original?.fileType) contentType = original.fileType;

        await FundRequestDocumentFile.findOneAndUpdate(
          fundRequestFile,
          { $set: { contentType, data: fileBuffer } },
          { upsert: true },
        );
      } catch (backfillError) {
        console.warn("Fund request document backfill skipped:", backfillError?.message || backfillError);
      }
    }

    return new Response(fileBuffer, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    console.error("File serve error:", err);
    return new Response("Internal Server Error", { status: 500 });
  }
}