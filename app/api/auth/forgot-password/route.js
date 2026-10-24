import { NextResponse } from "next/server";
import connectDB from "@/lib/mongoose";
import User from "@/models/User";
import Employee from "@/models/Employee";
import crypto from "crypto";
import { sendPasswordResetEmail } from "@/lib/email";

export async function POST(req) {
  try {
    const { username } = await req.json();
    if (!username) return NextResponse.json({ message: "Username required" }, { status: 400 });
    await connectDB();
    const user = await User.findOne({ username }).select("+resetPasswordToken +resetPasswordExpires");
    if (!user) return NextResponse.json({ message: "If account exists, reset email sent" });
    const employee = await Employee.findOne({ orgId: user.orgId, empId: user.username }).lean();
    const email = employee?.email;
    if (!email) return NextResponse.json({ message: "If account exists, reset email sent" });
    const token = crypto.randomBytes(32).toString("hex");
    const hashed = crypto.createHash("sha256").update(token).digest("hex");
    user.resetPasswordToken = hashed;
    user.resetPasswordExpires = new Date(Date.now() + 60 * 60 * 1000);
    await user.save();
    const appUrl = process.env.NEXT_PUBLIC_API_BASE_URL || new URL(req.url).origin;
    const resetUrl = `${appUrl}/reset-password?token=${token}`;
    await sendPasswordResetEmail(user.orgId, email, resetUrl);
    return NextResponse.json({ message: "If account exists, reset email sent" });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ message: "Something went wrong" }, { status: 500 });
  }
}