import { NextResponse } from "next/server";
import mongoose from "mongoose";
import connectDB from "@/lib/mongoose";
import TenderDocument from "@/models/TenderDocument";
import { requireAuth } from "@/lib/apiGuard";

export async function GET(req) {
  try {
    await connectDB();

    const token = await requireAuth(req);
    if (token instanceof Response) return token;

    const { searchParams } = new URL(req.url);
    const tenderId = searchParams.get("tenderId");

    if (!tenderId || !mongoose.Types.ObjectId.isValid(tenderId)) {
      return NextResponse.json(
        { message: "A valid tenderId is required" },
        { status: 400 },
      );
    }

    const docs = await TenderDocument.find({
      orgId: token.orgId,
      tenderId,
    }).sort({ createdAt: -1 });

    const data = docs.map((doc) => doc.toObject());

    return NextResponse.json({ data, total: data.length }, { status: 200 });
  } catch (err) {
    console.error("Get tender documents error:", err);
    return NextResponse.json({ message: "Something went wrong!" }, { status: 500 });
  }
}