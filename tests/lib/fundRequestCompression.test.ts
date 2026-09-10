// @vitest-environment node
import { describe, expect, it, vi, beforeEach } from "vitest";
import sharp from "sharp";
import { PDFDocument } from "pdf-lib";
import { compressFundRequestDocument, MAX_DOCUMENT_BYTES } from "@/lib/fundRequestCompression";
import { unzipSync } from "fflate";
import { randomBytes } from "crypto";

describe("Fund request document compression", () => {
  it("preserves files already within the limit byte for byte", async () => {
    const source = Buffer.from("An invoice document");
    const result = await compressFundRequestDocument(source, "invoice.txt");
    expect(result.buffer).toBe(source); expect(result.compressed).toBe(false);
    const boundary = Buffer.alloc(MAX_DOCUMENT_BYTES, 65);
    expect((await compressFundRequestDocument(boundary, "invoice.docx")).buffer).toBe(boundary);
  });
  it("compresses a large photo to a decodable JPEG within 500 KB", async () => {
    const source = await sharp(randomBytes(1200 * 1600 * 3), { raw: { width: 1200, height: 1600, channels: 3 } }).png().toBuffer();
    const result = await compressFundRequestDocument(source, "invoice.png");
    expect(source.length).toBeGreaterThan(MAX_DOCUMENT_BYTES);
    expect(result.buffer.length).toBeLessThanOrEqual(MAX_DOCUMENT_BYTES);
    expect(result.name).toBe("invoice.jpg"); expect(result.type).toBe("image/jpeg");
    const image = await sharp(result.buffer).metadata();
    expect(image.format).toBe("jpeg"); expect(image.height).toBeGreaterThanOrEqual(1200);
  }, 20000);
  it("optimizes PDF objects without losing pages or form values", async () => {
    const pdf = await PDFDocument.create();
    for (let i = 0; i < 4500; i++) pdf.addPage([100, 100]);
    pdf.getForm().createTextField("invoice").setText("INV-123");
    const source = Buffer.from(await pdf.save({ useObjectStreams: false }));
    expect(source.length).toBeGreaterThan(MAX_DOCUMENT_BYTES);
    const result = await compressFundRequestDocument(source, "invoice.pdf");
    expect(result.buffer.length).toBeLessThanOrEqual(MAX_DOCUMENT_BYTES);
    const reopened = await PDFDocument.load(result.buffer);
    expect(reopened.getPageCount()).toBe(4500);
    expect(reopened.getForm().getTextField("invoice").getText()).toBe("INV-123");
  }, 20000);
  it.each(["doc", "docx", "xls", "xlsx", "csv", "txt", "pptx", "bin"])("compresses oversized %s files to ZIP without losing a byte", async extension => {
    const source = Buffer.alloc(MAX_DOCUMENT_BYTES + 1000, 65);
    const name = `document.${extension}`;
    const result = await compressFundRequestDocument(source, name);
    expect(result.type).toBe("application/zip"); expect(result.name).toBe(name + ".zip");
    expect(result.buffer.length).toBeLessThanOrEqual(MAX_DOCUMENT_BYTES);
    expect(Buffer.from(unzipSync(result.buffer)[name])).toEqual(source);
  });
  it("preserves unusual PDFs and multi-format files in a lossless archive", async () => {
    const source = Buffer.alloc(MAX_DOCUMENT_BYTES + 1000, 32);
    const result = await compressFundRequestDocument(source, "locked.pdf");
    expect(result.type).toBe("application/zip");
    expect(Buffer.from(unzipSync(result.buffer)["locked.pdf"])).toEqual(source);
  });
  it("rejects incompressible content instead of exceeding the size cap", async () => {
    await expect(compressFundRequestDocument(randomBytes(MAX_DOCUMENT_BYTES + 1000), "data.bin")).rejects.toMatchObject({ status: 413 });
  });
});
