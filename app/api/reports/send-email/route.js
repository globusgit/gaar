import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/apiGuard";
import { sendPeriodReport } from "@/lib/reportEmail";

export async function POST(req) {
  const token = await requireAuth(req);
  if (token instanceof Response) return token;
  try {
    const { period = "weekly" } = await req.json().catch(() => ({}));
    const res = await sendPeriodReport(token.orgId, period);
    return NextResponse.json({ ok: true, email: res, period });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ message: "failed" }, { status: 500 });
  }
}