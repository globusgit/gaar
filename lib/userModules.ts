export const USER_MODULES = [
  "dashboard",
  "fund-request",
  "payments",
  "receivables",
  "employees",
  "clients",
  "work-orders",
  "tenders",
  "reports",
  "organizations",
  "users",
  "ai",
  "settings",
  "master-lists",
  "system-settings",
  "audit-logs",
  "tasks",
  "task-dashboard",
] as const;

export type UserModule = (typeof USER_MODULES)[number];

export const BASIC_USER_MODULES: UserModule[] = [
  "dashboard",
  "fund-request",
  "payments",
  "settings",
];

export const ADMIN_MODULES: UserModule[] = [
  "dashboard",
  "fund-request",
  "payments",
  "receivables",
  "employees",
  "clients",
  "work-orders",
  "tenders",
  "reports",
  "settings",
  "tasks",
];

export const ADMINISTRATOR_MODULES: UserModule[] = ADMIN_MODULES.filter(
  (m) => m !== "employees",
);

export const ORG_USER_MODULES: UserModule[] = [
  "dashboard",
  "fund-request",
  "payments",
  "receivables",
  "employees",
  "clients",
  "work-orders",
  "tenders",
  "reports",
  "organizations",
  "users",
  "settings",
  "master-lists",
  "tasks",
];

const USER_MODULE_SET = new Set<string>(USER_MODULES);

// "task-dashboard" is a separate module from "tasks". It is intended only for
// people whose designation is Director; everyone else only needs "tasks".
export const DIRECTOR_ONLY_MODULES: UserModule[] = ["task-dashboard"];

export function isDirectorDesignation(designation: unknown): boolean {
  return String(designation ?? "").trim().toLowerCase() === "director";
}

/**
 * Removes Director-only modules (Task Dashboard) unless the person is a
 * Director (by designation, or by DIRECTOR role). Other modules are untouched.
 */
export function filterModulesForDesignation(
  modules: string[],
  designation: unknown,
  role?: string,
): string[] {
  if (isDirectorDesignation(designation) || role === "DIRECTOR" || role === "SYS_ADMIN") {
    return modules;
  }
  return modules.filter(
    (m) => !(DIRECTOR_ONLY_MODULES as string[]).includes(m),
  );
}

export function normalizeUserModules(value: unknown): UserModule[] | null {
  if (!Array.isArray(value)) return null;

  const modules = [...new Set(value.map(String))];
  if (modules.some((module) => !USER_MODULE_SET.has(module))) return null;

  return modules as UserModule[];
}

/**
 * Lenient variant: de-duplicates and silently drops
 * unknown values instead of rejecting the whole list. Use when reading stored
 * data (login/session) so one stale value can never wipe out every module.
 */
export function sanitizeUserModules(value: unknown): UserModule[] {
  if (!Array.isArray(value)) return [];

  const modules = value
    .map(String)
    .filter((m) => USER_MODULE_SET.has(m));

  return [...new Set(modules)] as UserModule[];
}

export function getEffectiveUserModules(role: string, value: unknown): UserModule[] {
  const sanitized = sanitizeUserModules(value);
  if (sanitized.length > 0) return sanitized;
  if (role === "USER") return [...BASIC_USER_MODULES];
  return [];
}