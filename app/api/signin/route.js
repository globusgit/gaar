import { NextResponse } from "next/server";
import connectDB from "@/lib/mongoose";
import User from "@/models/User";
import bcrypt from "bcryptjs";
import { rateLimit, rateLimitKey } from "@/lib/rateLimit";
import { createHmac } from "crypto";

// Simple signed token for mobile API sessions (not a replacement for NextAuth web sessions)
function createMobileToken(payload) {
  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET || "gaar-mobile-secret";
  const data = JSON.stringify(payload);
  const sig = createHmac("sha256", secret).update(data).digest("hex");
  const encoded = Buffer.from(data).toString("base64url");
  return `${encoded}.${sig}`;
}

export async function POST(req) {
  try {
    const { username, password } = await req.json();

    if (!username || !password) {
      return NextResponse.json(
        { message: "Invalid credentials" },
        { status: 401 },
      );
    }

    const rl = rateLimit(rateLimitKey(username, "login"), 10, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { message: "Too many attempts. Please try again later." },
        { status: 429 },
      );
    }

    await connectDB();
    const user = await User.findOne({ username }).select("+password");
    if (!user) {
      return NextResponse.json(
        { message: "Invalid credentials" },
        { status: 401 },
      );
    }
    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
      return NextResponse.json(
        { message: "Invalid credentials" },
        { status: 401 },
      );
    }

    const tokenPayload = {
      id: user._id.toString(),
      username: user.username,
      role: user.role,
      modules: user.modules || [],
      orgId: user.orgId || "",
      iat: Date.now(),
    };

    const token = createMobileToken(tokenPayload);

    return NextResponse.json(
      {
        message: "Login Successful",
        token,
        orgId: user.orgId || "",
        user: {
          _id: user._id.toString(),
          username: user.username,
          role: user.role,
          orgId: user.orgId || "",
          email: user.email || "",
          phone: user.phone || "",
          modules: user.modules || [],
        },
      },
      { status: 200 },
    );
  } catch (err) {
    console.error("[signin]", err);
    return NextResponse.json(
      { message: "Something went wrong!" },
      { status: 500 },
    );
  }
}
