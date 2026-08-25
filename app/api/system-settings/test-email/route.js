import { NextResponse } from "next/server";
import { requireAuth, hasModuleAccess } from "@/lib/apiGuard";
import { sendSmtpTestEmail } from "@/lib/email";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req) {
  const token = await requireAuth(req);
  if (token instanceof Response) return token;

  if (!hasModuleAccess(token, "system-settings")) {
    return NextResponse.json(
      { message: "Forbidden: System Settings module required" },
      { status: 403 },
    );
  }

  try {
    const { recipient, orgId: requestedOrgId } = await req.json();
    if (typeof recipient !== "string" || !EMAIL_PATTERN.test(recipient.trim())) {
      return NextResponse.json({ message: "Enter a valid test recipient email" }, { status: 400 });
    }

    const orgId = token.role === "SYS_ADMIN" && requestedOrgId
      ? requestedOrgId
      : token.orgId;
    if (!orgId) {
      return NextResponse.json({ message: "Organization is required" }, { status: 400 });
    }

    const result = await sendSmtpTestEmail(orgId, recipient.trim(), new URL(req.url).origin);
    if (!result.sent) {
      const messages = {
        "email-disabled-or-incomplete": "Enable email notifications and complete all SMTP settings first.",
        "invalid-smtp-port": "The configured SMTP port is invalid.",
        "delivery-failed": "SMTP rejected the message. Check the server terminal for details.",
        "notification-failed": "The test email could not be sent. Check the server terminal for details.",
      };
      return NextResponse.json(
        { message: messages[result.reason] || "The test email could not be sent." },
        { status: 502 },
      );
    }

    return NextResponse.json({ message: `Test email sent successfully to ${recipient.trim()}` });
  } catch (error) {
    console.error("Test email endpoint failed:", error);
    return NextResponse.json(
      { message: "The test email could not be sent. Check the server terminal for details." },
      { status: 500 },
    );
  }
}
