import sharp from "sharp";
import { PDFDocument, PDFSignature } from "pdf-lib";
import path from "path";
import { zip } from "fflate";

export const MAX_DOCUMENT_BYTES = 500 * 1024;
export const MAX_SOURCE_BYTES = 20 * 1024 * 1024;
export class DocumentCompressionError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}
const mimeTypes: Record<string, string> = {
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif",
  ".pdf": "application/pdf", ".doc": "application/msword", ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xls": "application/vnd.ms-excel", ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ".csv": "text/csv", ".txt": "text/plain",
};
export async function compressFundRequestDocument(source: Buffer, name: string) {
  const extension = path.extname(name).toLowerCase();
  const type = mimeTypes[extension] || "application/octet-stream";
  if (!source.length) throw new DocumentCompressionError("The document is empty.");
  if (source.length > MAX_SOURCE_BYTES) throw new DocumentCompressionError("Choose a source file smaller than 20 MB.", 413);
  if (source.length <= MAX_DOCUMENT_BYTES) return { buffer: source, name, type, compressed: false };

  if ([".jpg", ".jpeg", ".png", ".webp"].includes(extension)) {
    try {
      const image = sharp(source, { limitInputPixels: 40_000_000, failOn: "error" });
      const metadata = await image.metadata();
      if ((metadata.pages || 1) > 1) return zipOriginal(source, name);
      // Bound resizing/quality to keep invoices legible; never silently store an oversized result.
      for (const edge of [2400, 2000, 1600, 1200]) {
        for (const quality of [85, 75, 65]) {
          const buffer = await image.clone().rotate().resize({ width: edge, height: edge, fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality, mozjpeg: true }).toBuffer();
          if (buffer.length <= MAX_DOCUMENT_BYTES) return { buffer, name: name.slice(0, -extension.length) + ".jpg", type: "image/jpeg", compressed: true };
        }
      }
    } catch {
      // Unsupported image encodings are archived intact instead of dropping frames or content.
      return zipOriginal(source, name);
    }
  } else if (extension === ".pdf") {
    try {
      const pdf = await PDFDocument.load(source, { updateMetadata: false });
      // Rewriting signed PDFs invalidates signatures; ZIP preserves the exact signed bytes.
      if (source.includes(Buffer.from("/ByteRange")) || pdf.getForm().getFields().some(field => field instanceof PDFSignature)) {
        return zipOriginal(source, name);
      }
      const buffer = Buffer.from(await pdf.save({ useObjectStreams: true, updateFieldAppearances: false }));
      if (buffer.length <= MAX_DOCUMENT_BYTES) return { buffer, name, type, compressed: true };
    } catch {
      // Encrypted or unusual PDFs can still be losslessly archived.
      return zipOriginal(source, name);
    }
  }
  return zipOriginal(source, name);
}

async function zipOriginal(source: Buffer, name: string) {
  const entryName = path.basename(name.replace(/\\/g, "/")).replace(/[\x00-\x1f]/g, "_") || "document";
  const zipped = await new Promise<Uint8Array>((resolve, reject) => {
    zip({ [entryName]: new Uint8Array(source) }, { level: 9 }, (error, data) => error ? reject(error) : resolve(data));
  });
  const buffer = Buffer.from(zipped);
  if (buffer.length <= MAX_DOCUMENT_BYTES) return { buffer, name: `${entryName}.zip`, type: "application/zip", compressed: true };
  throw new DocumentCompressionError("This file cannot be reduced to 500 KB while preserving its content. Choose a smaller file or split the document and upload each part separately.", 413);
}
