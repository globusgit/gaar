import { beforeAll, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import User from "@/models/User";
import Organization from "@/models/Organization";
import ReceivableInfo from "@/models/ReceivableInfo";
const auth = vi.hoisted(() => ({ id: "" }));
vi.mock("@/lib/apiGuard", () => ({ requireAuth: vi.fn(async () => auth) }));
let dashboard: typeof import("@/app/api/director-dashboard/route");
let access: typeof import("@/app/api/director-access/route");
beforeAll(async () => { dashboard = await import("@/app/api/director-dashboard/route"); access = await import("@/app/api/director-access/route"); });
async function setup(enabled = true, role = "DIRECTOR") {
  const user = await User.create({ username: "director", password: "test", employeeName: "Director", orgId: "A", role, status: "Active", directorDashboardAccess: enabled, directorOrgIds: ["A"] });
  auth.id = String(user._id);
  for (const orgId of ["A", "B"]) {
    await Organization.create({ orgId, orgName: orgId, address: "Test", city: "Test" });
    await ReceivableInfo.create({ orgId, type: "Invoice", description: "Test", vertical: "IT", subVertical: "IT", paymentFrom: "Client", status: "Pending", receivableAmount: orgId === "A" ? 100 : 999, receivedAmount: 20, balanceReceivableAmount: orgId === "A" ? 80 : 979, dueDate: "2020-01-01" });
  }
  return user;
}
const get = (query = "") => new NextRequest("http://localhost/api/director-dashboard" + query);
const put = (body: object) => new NextRequest("http://localhost/api/director-access", { method: "PUT", body: JSON.stringify(body) });
describe("Director dashboard authorization", () => {
  it("returns only assigned companies and their totals", async () => {
    await setup(); const res = await dashboard.GET(get()); expect(res.status).toBe(200);
    const data = await res.json(); expect(data.companies).toHaveLength(1); expect(data.summary).toHaveLength(1);
    expect(data.summary[0]).toMatchObject({ orgId: "A", receivable: 100, received: 20, outstanding: 80, overdue: 80 });
    expect(data.overdue).toHaveLength(1); expect(data.overdue[0].orgId).toBe("A");
    expect((await dashboard.GET(get("?orgId=B"))).status).toBe(403);
  });
  it("denies unassigned users including system administrators", async () => {
    await setup(false, "SYS_ADMIN"); expect((await dashboard.GET(get())).status).toBe(403);
  });
  it("denies normal users even if director flags are set", async () => {
    await setup(true, "USER"); expect((await dashboard.GET(get())).status).toBe(403);
  });
  it("checks revocation and inactive status immediately", async () => {
    const user = await setup(); await User.updateOne({ _id: user._id }, { status: "Inactive" });
    expect((await dashboard.GET(get())).status).toBe(403);
    await User.updateOne({ _id: user._id }, { status: "Active", directorDashboardAccess: false });
    expect((await dashboard.GET(get())).status).toBe(403);
  });
  it("prevents ordinary users granting themselves access", async () => {
    const user = await setup(false, "USER"); expect((await access.PUT(put({ userId: String(user._id), enabled: true, orgIds: ["B"] }))).status).toBe(403);
  });
  it("allows only valid company assignments by system administrators", async () => {
    const user = await setup(false, "SYS_ADMIN");
    expect((await access.PUT(put({ userId: String(user._id), enabled: true, orgIds: ["missing"] }))).status).toBe(400);
    expect((await access.PUT(put({ userId: String(user._id), enabled: true, orgIds: [] }))).status).toBe(400);
    expect((await access.PUT(put({ userId: String(user._id), enabled: true, orgIds: ["A", "B"] }))).status).toBe(400);
    const director = await User.create({ username: "director2", password: "test", employeeName: "Director", orgId: "A", role: "DIRECTOR", status: "Active" });
    expect((await access.PUT(put({ userId: String(director._id), enabled: true, orgIds: ["A", "B"] }))).status).toBe(200);
    auth.id = String(director._id);
    expect((await (await dashboard.GET(get())).json()).summary).toHaveLength(2);
  });
});
