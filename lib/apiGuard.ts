import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { createHmac } from "crypto";

function usesSecureCookies(req: NextRequest): boolean {
  const forwardedProto = req.headers.get("x-forwarded-proto");
  return forwardedProto === "https" || req.nextUrl.protocol === "https:";
}

/**
 * Verifies a mobile HMAC-signed Bearer token created by /api/signin.
 * Returns the decoded payload or null if invalid/expired.
 */
function verifyMobileToken(bearerToken: string): Record<string, unknown> | null {
  try {
    const secret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET ?? "gaar-mobile-secret";
    const parts = bearerToken.split(".");
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    const data = Buffer.from(encoded, "base64url").toString("utf-8");
    const expectedSig = createHmac("sha256", secret).update(data).digest("hex");
    if (sig !== expectedSig) return null;
    return JSON.parse(data) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export async function getAuthToken(req: NextRequest): Promise<any> {
  // 1. Try mobile Bearer token first (Authorization: Bearer <hmac-token>)
  const authHeader = req.headers.get("authorization") ?? req.headers.get("Authorization");
  if (authHeader?.startsWith("Bearer ")) {
    const bearerToken = authHeader.slice(7).trim();
    const payload = verifyMobileToken(bearerToken);
    if (payload) {
      // Return same shape as NextAuth token so all guards work unchanged
      return {
        id: payload.id as string,
        username: payload.username as string,
        role: payload.role as string,
        modules: Array.isArray(payload.modules) ? payload.modules as string[] : [],
        orgId: payload.orgId as string,
        sub: payload.id as string,
      };
    }
  }

  // 2. Fall back to NextAuth session cookie (web clients)
  return getToken({
    req,
    secret: process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET,
    secureCookie: usesSecureCookies(req),
  });
}

export async function requireAuth(req: NextRequest) {
  const token = await getAuthToken(req);

  if (!token?.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  return token;
}

export async function requireOrgScope(req: NextRequest, entityOrgId?: string | null, tokenOrgId?: string | null) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;
  const orgId = tokenOrgId || auth.orgId;

  if (!orgId) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  if (entityOrgId && entityOrgId !== orgId) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  return orgId;
}

export function sanitizeSortField(field: string): string {
  const allowed = new Set([
    "createdAt",
    "updatedAt",
    "name",
    "orgId",
    "status",
    "tenderNo",
    "empId",
    "employeeId",
    "phone",
    "email",
    "amount",
    "balanceAmount",
    "paidAmount",
    "requestAmount",
    "receivableAmount",
    "receivedAmount",
    "frNo",
    "woNo",
    "clientName",
    "contactName",
    "designation",
    "title",
    "subject",
    "isActive",
    "isApproved",
    "isAuthorized",
    "role",
    "client",
    "clientId",
    "website",
    "emailId",
    "state",
    "_id",
  ]);
  return allowed.has(field) ? field : "createdAt";
}

export function sanitizeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

type SearchFieldConfig = {
  stringFields?: string[];
  numberFields?: string[];
  dateFields?: string[];
};

/**
 * Builds a Mongo/Mongoose $or clause that searches across string, number, and
 * date fields for a single free-text term. $regex only matches string BSON
 * values, so number/date fields are matched via $expr + $toString /
 * $dateToString instead.
 */
export function buildSearchOr(
  rawSearch: string,
  { stringFields = [], numberFields = [], dateFields = [] }: SearchFieldConfig,
): Record<string, unknown>[] {
  const escapedSearch = sanitizeRegex(rawSearch);

  return [
    ...stringFields.map((field) => ({
      [field]: { $regex: escapedSearch, $options: "i" },
    })),
    ...numberFields.map((field) => ({
      $expr: {
        $regexMatch: {
          input: { $toString: { $ifNull: [`$${field}`, ""] } },
          regex: escapedSearch,
          options: "i",
        },
      },
    })),
    ...dateFields.map((field) => ({
      $expr: {
        $regexMatch: {
          input: {
            $cond: [
              { $ifNull: [`$${field}`, false] },
              { $dateToString: { date: `$${field}`, format: "%Y-%m-%d" } },
              "",
            ],
          },
          regex: escapedSearch,
          options: "i",
        },
      },
    })),
  ];
}

export function isAdminOrSysAdmin(token: { role: string } | null | undefined): boolean {
  return token?.role === "SYS_ADMIN" || token?.role === "ADMIN";
}

export function isSysAdmin(token: { role?: string } | null | undefined): boolean {
  return token?.role === "SYS_ADMIN";
}

export function hasModuleAccess(
  token: { role?: string; modules?: string[] } | null | undefined,
  module: string,
): boolean {
  return Boolean(
    token &&
      (token.role === "SYS_ADMIN" ||
        (Array.isArray(token.modules) && token.modules.includes(module))),
  );
}

const ROLE_LEVEL: Record<string, number> = {
  USER: 10,
  ACCOUNTANT: 20,
  ACCOUNTS: 20,
  MANAGER: 30,
  ORG_USER: 40,
  ADMIN: 40,
  DIRECTOR: 50,
  SYS_ADMIN: 100,
};

export function canAssignRole(
  actor: { role?: string } | null | undefined,
  targetRole: string,
): boolean {
  if (!actor?.role || !(targetRole in ROLE_LEVEL)) return false;
  if (actor.role === "DIRECTOR") return false;
  if (targetRole === "DIRECTOR") return actor.role === "SYS_ADMIN";
  if (targetRole === "SYS_ADMIN") return actor.role === "SYS_ADMIN";
  return (ROLE_LEVEL[actor.role] ?? 0) >= ROLE_LEVEL[targetRole];
}

export function canManageRole(
  actor: { role?: string } | null | undefined,
  existingRole: string,
): boolean {
  if (!actor?.role || !(existingRole in ROLE_LEVEL)) return false;
  if (actor.role === "DIRECTOR") return false;
  if (actor.role === "SYS_ADMIN") return true;
  if (existingRole === "SYS_ADMIN") return false;
  return (ROLE_LEVEL[actor.role] ?? 0) >= ROLE_LEVEL[existingRole];
}

export function canAccessOrg(
  token: { role?: string; orgId?: string | null } | null | undefined,
  orgId: string | null | undefined,
): boolean {
  return Boolean(token && orgId && (token.orgId === orgId || isSysAdmin(token)));
}
