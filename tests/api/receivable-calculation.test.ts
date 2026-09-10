import { describe, it, expect, vi, beforeAll } from "vitest";
import { NextRequest } from "next/server";
vi.mock("@/lib/apiGuard", () => ({
  requireAuth: vi.fn(async () => ({ orgId: "TESTORG" })),
  requireOrgScope: vi.fn(async () => "TESTORG"),
  sanitizeSortField: (s: string) => s,
  sanitizeRegex: (s: string) => s,
  buildSearchOr: vi.fn(),
}));
vi.mock("@/lib/activityLog", () => ({ logActivity: vi.fn() }));
vi.mock("@/lib/notification", () => ({ notifyOrg: vi.fn() }));
let POST: typeof import("@/app/api/receivable/route").POST;
let updateCollection: typeof import("@/app/api/receivable/route").PUT;
let PUT: typeof import("@/app/api/receivable/[id]/route").PUT;
let dashboard: typeof import("@/app/api/receivable/dashboard/route").GET;
beforeAll(async () => {
  ({ POST, PUT: updateCollection } = await import("@/app/api/receivable/route"));
  ({ PUT } = await import("@/app/api/receivable/[id]/route"));
  ({ GET: dashboard } = await import("@/app/api/receivable/dashboard/route"));
});
import ReceivableInfo from "@/models/ReceivableInfo";
const req = (body: object, method = "POST") => new NextRequest("http://localhost/api/receivable", { method, body: JSON.stringify(body) });
const base = { type: "Invoice", description: "Test", vertical: "IT", subVertical: "Services", paymentFrom: "Client", status: "Pending", baseAmount: 1000, gstAmount: 180, gstDeduction: 20, tdsDeduction: 30, receivableAmount: 9999 };
async function totals() {
  return (await dashboard(new NextRequest("http://localhost/api/receivable/dashboard"), undefined)).json();
}
describe("Manual deductions and dashboard totals", () => {
  it("keeps manually entered totals when reference amounts change through either API", async () => {
    const response = await POST(req({ ...base, receivableAmount: 1500 }));
    expect(response.status).toBe(200);
    const { data } = await response.json();
    expect(data.receivableAmount).toBe(1500);
    await ReceivableInfo.updateOne({ _id: data._id }, { receivedAmount: 200, balanceReceivableAmount: 1300 });
    const edited = await PUT(req({ baseAmount: 5000, gstAmount: 900, tdsDeduction: 800 }, "PUT"), { params: Promise.resolve({ id: data._id }) });
    expect(edited.status).toBe(200);
    expect(await totals()).toMatchObject({ totalReceivableAmount: 1500, totalReceivedAmount: 200, totalBalanceReceivableAmount: 1300 });
    expect((await updateCollection(req({ id: data._id, gstAmount: 200, otherDeduction: 10000 }, "PUT"))).status).toBe(200);
    expect(await totals()).toMatchObject({ totalReceivableAmount: 1500, totalReceivedAmount: 200, totalBalanceReceivableAmount: 1300 });
    expect((await updateCollection(req({ id: data._id, receivableAmount: 1200 }, "PUT"))).status).toBe(200);
    expect(await totals()).toMatchObject({ totalReceivableAmount: 1200, totalReceivedAmount: 200, totalBalanceReceivableAmount: 1000 });
    expect((await PUT(req({ receivableAmount: 199 }, "PUT"), { params: Promise.resolve({ id: data._id }) })).status).toBe(400);
  });
  it("preserves direct amount entry for legacy records without a breakdown", async () => {
    const { baseAmount, gstAmount, gstDeduction, tdsDeduction, ...legacy } = base;
    const response = await POST(req({ ...legacy, receivableAmount: 500 }));
    const { data } = await response.json();
    expect(response.status).toBe(200);
    expect((await updateCollection(req({ id: data._id, receivableAmount: 650 }, "PUT"))).status).toBe(200);
    expect(await totals()).toMatchObject({ totalReceivableAmount: 650, totalBalanceReceivableAmount: 650 });
  });
  it("allows information-only deductions even if they exceed the base amount", async () => {
    expect((await POST(req({ ...base, tdsDeduction: 2000 }))).status).toBe(200);
    expect(await totals()).toMatchObject({ totalReceivableAmount: 9999, totalBalanceReceivableAmount: 9999 });
  });
  it("keeps decimal receipts exact and rejects stale edits", async () => {
    const response = await POST(req({ ...base, receivableAmount: 0.3, baseAmount: 0.3, gstAmount: 0, gstDeduction: 0, tdsDeduction: 0 }));
    const { data } = await response.json();
    const { POST: receive } = await import("@/app/api/transaction/route");
    const receipt = (amount: string) => req({ entityType: "RECEIVABLE", entityId: data._id, amount, paidTo: "Client", txnDate: "2026-09-06" });
    expect((await receive(receipt("0.10"))).status).toBe(200);
    expect((await PUT(req({ ...data, baseAmount: 1 }, "PUT"), { params: Promise.resolve({ id: data._id }) })).status).toBe(409);
    expect((await receive(receipt("0.20"))).status).toBe(200);
    expect(await totals()).toMatchObject({ totalReceivableAmount: 0.3, totalReceivedAmount: 0.3, totalBalanceReceivableAmount: 0 });
    expect((await receive(receipt("0.01"))).status).toBe(400);
  });
  it("rejects excess precision without saving a record", async () => {
    expect((await POST(req({ ...base, tdsDeduction: 1.005 }))).status).toBe(400);
    expect((await POST(req({ ...base, baseAmount: "Infinity" }))).status).toBe(400);
    expect(await ReceivableInfo.countDocuments()).toBe(0);
  });
  it("removes a receipt when a competing update wins", async () => {
    const { data } = await (await POST(req(base))).json();
    const { POST: receive } = await import("@/app/api/transaction/route");
    const spy = vi.spyOn(ReceivableInfo, "findOneAndUpdate").mockResolvedValueOnce(null);
    try {
      const response = await receive(req({ entityType: "RECEIVABLE", entityId: data._id, amount: 100, paidTo: "Client", txnDate: "2026-09-06" }));
      expect(response.status).toBe(409);
      const TransactionInfo = (await import("@/models/TransactionInfo")).default;
      expect(await TransactionInfo.countDocuments()).toBe(0);
      expect(await totals()).toMatchObject({ totalReceivedAmount: 0, totalBalanceReceivableAmount: 9999 });
    } finally { spy.mockRestore(); }
  });

  it.each(["item", "collection"])("preserves existing totals when a full form only changes metadata (%s)", async (route) => {
    const saved = await ReceivableInfo.create({ ...base, orgId: "TESTORG", receivableAmount: 1500, receivedAmount: 200, balanceReceivableAmount: 1300, status: "On Hold" });
    const payload = { ...saved.toObject(), id: String(saved._id), description: "Updated description", baseAmount: "1000.00", tdsDeduction: "30.00" };
    const response = route === "item"
      ? await PUT(req(payload, "PUT"), { params: Promise.resolve({ id: String(saved._id) }) })
      : await updateCollection(req(payload, "PUT"));
    expect(response.status).toBe(200);
    const result = await ReceivableInfo.findById(saved._id);
    expect(result.description).toBe("Updated description");
    expect(result.receivableAmount).toBe(1500);
    expect(result.receivedAmount).toBe(200);
    expect(result.balanceReceivableAmount).toBe(1300);
    expect(result.status).toBe("On Hold");
    expect(await totals()).toMatchObject({ totalReceivableAmount: 1500, totalReceivedAmount: 200, totalBalanceReceivableAmount: 1300 });
  });

  it("keeps all deductions informational and preserves gross totals on repeated saves", async () => {
    const response = await POST(req({ ...base, enteredReceivableAmount: 1000, penaltyDeduction: 100, gstDeduction: 800, tdsDeduction: 700, otherDeduction: 600 }));
    expect(response.status).toBe(200);
    const { data } = await response.json();
    expect(data.enteredReceivableAmount).toBe(1000); expect(data.receivableAmount).toBe(1000);
    await ReceivableInfo.updateOne({ _id: data._id }, { receivedAmount: 200, balanceReceivableAmount: 800 });
    expect(await totals()).toMatchObject({ totalReceivableAmount: 1000, totalReceivedAmount: 200, totalBalanceReceivableAmount: 800 });
    for (let i = 0; i < 2; i++) {
      const saved = await ReceivableInfo.findById(data._id);
      expect((await PUT(req({ ...saved.toObject(), description: "Updated" }, "PUT"), { params: Promise.resolve({ id: data._id }) })).status).toBe(200);
      expect(await totals()).toMatchObject({ totalReceivableAmount: 1000, totalBalanceReceivableAmount: 800 });
    }
    expect((await updateCollection(req({ id: data._id, penaltyDeduction: 200 }, "PUT"))).status).toBe(200);
    expect(await totals()).toMatchObject({ totalReceivableAmount: 1000, totalBalanceReceivableAmount: 800 });
    expect((await updateCollection(req({ id: data._id, penaltyDeduction: 0 }, "PUT"))).status).toBe(200);
    expect(await totals()).toMatchObject({ totalReceivableAmount: 1000, totalBalanceReceivableAmount: 800 });
    expect((await updateCollection(req({ id: data._id, penaltyDeduction: 1801 }, "PUT"))).status).toBe(200);
  });
  it("preserves old information-only records when saved with a gross amount", async () => {
    const old = await ReceivableInfo.create({ ...base, orgId: "TESTORG", receivableAmount: 1000, penaltyDeduction: 100, receivedAmount: 200, balanceReceivableAmount: 800 });
    expect((await updateCollection(req({ id: String(old._id), enteredReceivableAmount: 1000, penaltyDeduction: 100 }, "PUT"))).status).toBe(200);
    expect(await totals()).toMatchObject({ totalReceivableAmount: 1000, totalBalanceReceivableAmount: 800 });
    const saved = await ReceivableInfo.findById(old._id);
    expect((await updateCollection(req({ ...saved.toObject(), id: String(old._id) }, "PUT"))).status).toBe(200);
    expect(await totals()).toMatchObject({ totalReceivableAmount: 1000, totalBalanceReceivableAmount: 800 });
  });

  it.each(["item", "collection"])("repairs a legacy penalty-reduced total and permits receiving the full balance (%s)", async (route) => {
    const old = await ReceivableInfo.create({ ...base, orgId: "TESTORG", enteredReceivableAmount: 1180,
      receivableAmount: 1080, penaltyDeduction: 100, receivedAmount: 200, balanceReceivableAmount: 880 });
    const payload = { ...old.toObject(), id: String(old._id) };
    const response = route === "item"
      ? await PUT(req(payload, "PUT"), { params: Promise.resolve({ id: String(old._id) }) })
      : await updateCollection(req(payload, "PUT"));
    expect(response.status).toBe(200);
    expect(await totals()).toMatchObject({ totalReceivableAmount: 1180, totalReceivedAmount: 200, totalBalanceReceivableAmount: 980 });
    const { GET } = await import("@/app/api/receivable/route");
    const listing = await (await GET(new NextRequest("http://localhost/api/receivable"))).json();
    expect(listing.data[0].receivableAmount).toBe(1180);
    const { POST: receive } = await import("@/app/api/transaction/route");
    expect((await receive(req({ entityType: "RECEIVABLE", entityId: String(old._id), amount: 980,
      paidTo: "Client", txnDate: "2026-09-10" }))).status).toBe(200);
    expect(await totals()).toMatchObject({ totalReceivableAmount: 1180, totalReceivedAmount: 1180, totalBalanceReceivableAmount: 0 });
  });
  it("repairs a balance previously reduced by penalty on save", async () => {
    const old = await ReceivableInfo.create({ ...base, orgId: "TESTORG", enteredReceivableAmount: 1180,
      receivableAmount: 1180, penaltyDeduction: 100, receivedAmount: 200, balanceReceivableAmount: 880 });
    expect((await updateCollection(req({ id: String(old._id), description: "Updated" }, "PUT"))).status).toBe(200);
    expect(await totals()).toMatchObject({ totalReceivableAmount: 1180, totalBalanceReceivableAmount: 980 });
  });

});
