import fs from "fs";
import path from "path";
import EmployeePhoto from "@/models/EmployeePhoto";
import { EMPLOYEE_UPLOAD_DIR } from "@/lib/uploadConfig";

const MAX_PHOTO_SIZE = 5 * 1024 * 1024;
const ALLOWED_PHOTO_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

export async function saveEmployeePhoto(
  file: File,
  fileName: string,
  orgId: string,
) {
  if (!ALLOWED_PHOTO_TYPES.has(file.type)) {
    throw new Error("PHOTO_TYPE_INVALID");
  }
  if (file.size > MAX_PHOTO_SIZE) {
    throw new Error("PHOTO_TOO_LARGE");
  }

  const buffer = Buffer.from(await file.arrayBuffer());

  await EmployeePhoto.findOneAndUpdate(
    { orgId: String(orgId), fileName },
    { $set: { contentType: file.type, data: buffer } },
    { upsert: true, returnDocument: "after" },
  );

  if (!fs.existsSync(/* turbopackIgnore: true */ EMPLOYEE_UPLOAD_DIR)) {
    fs.mkdirSync(/* turbopackIgnore: true */ EMPLOYEE_UPLOAD_DIR, { recursive: true });
  }
  fs.writeFileSync(
    /* turbopackIgnore: true */ path.join(EMPLOYEE_UPLOAD_DIR, fileName),
    buffer,
  );
}

export function getPhotoUploadMessage(error: unknown): string | null {
  if (!(error instanceof Error)) return null;
  if (error.message === "PHOTO_TYPE_INVALID") {
    return "Photo must be a JPEG, PNG, WebP, or GIF image";
  }
  if (error.message === "PHOTO_TOO_LARGE") {
    return "Photo must be 5 MB or smaller";
  }
  return null;
}
