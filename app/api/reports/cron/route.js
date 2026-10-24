import { NextResponse } from "next/server";
import connectDB from "@/lib/mongoose";
import Organization from "@/models/Organization";
import { sendPeriodReport } from "@/lib/reportEmail";

export async function GET(req) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = req.headers.get("authorization");
    if (auth !== `Bearer ${secret}`) return NextResponse.json({ message: "unauthorized" }, { status: 401 });
  }
  try {
    await connectDB();
    const { searchParams } = new URL(req.url);
    const period = searchParams.get("period") || "weekly";
    const orgs = await Organization.find({}).lean();
    const results = [];
    for (const org of orgs) {
      const orgId = String(org._id);
      try {
        const r = await sendPeriodReport(orgId, period);
        results.push({ orgId, ok: true, r });
      } catch (e) {
        results.push({ orgId, ok: false, error: String(e) });
      }
    }
    return NextResponse.json({ ok: true, period, results });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ message: "failed" }, { status: 500 });
  }
}