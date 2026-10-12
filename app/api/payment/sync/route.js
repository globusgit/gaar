// FILE PATH: app/api/payment/sync/route.js   (NEW FILE - create folder app/api/payment/sync/)
// Copy everything below this line into the file at the path above.

import { NextResponse } from "next/server";
import connectDB from "@/lib/mongoose";
import { requireAuth } from "@/lib/apiGuard";
import { syncAuthorizedPayments, diagnoseFundRequestPayment } from "@/lib/authorizedPayments";

/**
 * GET /api/payment/sync               -> creates missing payments for all authorized FRs of the org
 * GET /api/payment/sync?frNo=FR13     -> same for one FR, plus a diagnosis of why it was/wasn't visible
 * Allowed for ADMIN, SYS_ADMIN and Directors.
 */
export async function GET(req) {
  await connectDB();

  const token = await requireAuth(req);
  if (token instanceof Response) return token;

  const allowed =
    token.role === "ADMIN" || token.role === "SYS_ADMIN" || token.designation === "Director";
  if (!allowed) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const frNo = searchParams.get("frNo") || undefined;

  const sync = await syncAuthorizedPayments(token.orgId, frNo);
  const diagnosis = frNo ? await diagnoseFundRequestPayment(token.orgId, frNo) : undefined;

  return NextResponse.json({ sync, diagnosis });
}