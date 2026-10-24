// FILE PATH: gaar-production-main/app/api/work-order/documents/route.js
// (Replace/create this file with the full code below; remove this header line)

import { NextResponse } from "next/server";
import mongoose from "mongoose";
import connectDB from "@/lib/mongoose";
import WorkOrderDocument from "@/models/WorkOrderDocument";
import { requireAuth } from "@/lib/apiGuard";

export async function GET(req) {
  try {
    await connectDB();

    const token = await requireAuth(req);
    if (token instanceof Response) return token;

    const { searchParams } = new URL(req.url);
    const workOrderId = searchParams.get("workOrderId");

    if (!workOrderId || !mongoose.Types.ObjectId.isValid(workOrderId)) {
      return NextResponse.json(
        { message: "A valid workOrderId is required" },
        { status: 400 },
      );
    }

    const docs = await WorkOrderDocument.find({
      orgId: token.orgId,
      workOrderId,
    }).sort({ createdAt: -1 });

    const data = docs.map((doc) => doc.toObject());

    return NextResponse.json({ data, total: data.length }, { status: 200 });
  } catch (err) {
    console.error("Get work order documents error:", err);
    return NextResponse.json({ message: "Something went wrong!" }, { status: 500 });
  }
}