import { beforeEach, describe, expect, it, vi } from "vitest";
import { randomBytes } from "crypto";
import { MAX_DOCUMENT_BYTES } from "@/lib/fundRequestCompression";
const mocks = vi.hoisted(() => ({ exists: vi.fn(), create: vi.fn(), write: vi.fn(), unlink: vi.fn() }));
vi.mock("@/lib/mongoose", () => ({ default: vi.fn() }));
vi.mock("@/lib/apiGuard", () => ({ requireAuth: vi.fn(async () => ({ orgId: "TESTORG", username: "tester" })) }));
vi.mock("@/models/FundRequest", () => ({ default: { exists: mocks.exists } }));
vi.mock("@/models/FundRequestDocument", () => ({ default: { create: mocks.create } }));
vi.mock("fs", () => ({ default: { existsSync: () => true, mkdirSync: vi.fn(), writeFileSync: mocks.write, unlinkSync: mocks.unlink } }));
import { POST } from "@/app/api/fund-request/upload/route";
const request = (size: number, random = false) => ({ formData: async () => new Map([
  ["file", { name: "invoice.txt", size, arrayBuffer: async () => random ? randomBytes(size) : Buffer.alloc(size, 65) }],
  ["requestNo", "FR123"], ["invoiceNo", "INV1"],
] as [string, unknown][]) });
beforeEach(() => { vi.clearAllMocks(); mocks.exists.mockResolvedValue({ _id: "fr" }); mocks.create.mockImplementation(async value => value); });
describe("Fund request upload persistence", () => {
  it("stores byte size and document metadata after validating company ownership", async () => {
    const response = await POST(request(500)); expect(response.status).toBe(201);
    expect(mocks.exists).toHaveBeenCalledWith({ frNo: "FR123", orgId: "TESTORG" });
    expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({ fileSize: 500, originalSize: 500, compressed: false, orgId: "TESTORG" }));
    expect(mocks.write).toHaveBeenCalledOnce();
  });
  it("does not save an oversized result", async () => {
    expect((await POST(request(MAX_DOCUMENT_BYTES + 1000, true))).status).toBe(413);
    expect(mocks.write).not.toHaveBeenCalled(); expect(mocks.create).not.toHaveBeenCalled();
  });
  it("rejects a request from another company before writing a file", async () => {
    mocks.exists.mockResolvedValue(null);
    expect((await POST(request(500))).status).toBe(404); expect(mocks.write).not.toHaveBeenCalled();
  });
  it("removes the stored file if database persistence fails", async () => {
    mocks.create.mockRejectedValue(new Error("database unavailable"));
    const silence = vi.spyOn(console, "error").mockImplementation(() => {});
    try { expect((await POST(request(500))).status).toBe(500); expect(mocks.unlink).toHaveBeenCalledOnce(); } finally { silence.mockRestore(); }
  });
});
