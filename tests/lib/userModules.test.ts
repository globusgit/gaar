import { describe, expect, it } from "vitest";
import {
  BASIC_USER_MODULES,
  getEffectiveUserModules,
  normalizeUserModules,
  sanitizeUserModules,
  filterModulesForDesignation,
  isDirectorDesignation,
  USER_MODULES,
} from "@/lib/userModules";

describe("user module permissions", () => {
  it("accepts every supported module, including AI", () => {
    expect(normalizeUserModules(USER_MODULES)).toEqual(USER_MODULES);
  });

  it("deduplicates assigned modules", () => {
    expect(normalizeUserModules(["dashboard", "payments", "payments"])).toEqual([
      "dashboard",
      "payments",
    ]);
  });

  it("rejects unknown modules and non-array input", () => {
    expect(normalizeUserModules(["dashboard", "unknown-module"])).toBeNull();
    expect(normalizeUserModules("dashboard")).toBeNull();
  });

  it("applies explicitly assigned modules for USER accounts when provided", () => {
    expect(getEffectiveUserModules("USER", ["employees", "tasks"])).toEqual([
      "employees",
      "tasks",
    ]);
  });

  it("falls back to basic modules for USER when no modules are provided", () => {
    expect(getEffectiveUserModules("USER", [])).toEqual(BASIC_USER_MODULES);
    expect(getEffectiveUserModules("USER", null)).toEqual(BASIC_USER_MODULES);
    expect(getEffectiveUserModules("USER", undefined)).toEqual(BASIC_USER_MODULES);
  });

  it("keeps assigned modules unchanged for other roles", () => {
    expect(getEffectiveUserModules("MANAGER", ["dashboard", "employees"])).toEqual([
      "dashboard",
      "employees",
    ]);
  });

  it("treats tasks and task-dashboard as separate modules", () => {
    expect(normalizeUserModules(["tasks"])).toEqual(["tasks"]);
    expect(normalizeUserModules(["tasks", "task-dashboard"])).toEqual([
      "tasks",
      "task-dashboard",
    ]);
  });

  it("keeps task-dashboard only for Director designation or role", () => {
    const mods = ["dashboard", "tasks", "task-dashboard"];
    expect(filterModulesForDesignation(mods, "Director")).toEqual(mods);
    expect(filterModulesForDesignation(mods, "Engineer", "DIRECTOR")).toEqual(mods);
    expect(filterModulesForDesignation(mods, "Engineer", "MANAGER")).toEqual([
      "dashboard",
      "tasks",
    ]);
    expect(isDirectorDesignation("director ")).toBe(true);
    expect(isDirectorDesignation("Administrator")).toBe(false);
  });

  it("does not wipe every module when a stored list contains a stale value", () => {
    expect(
      getEffectiveUserModules("ADMIN", ["dashboard", "tasks", "bogus"]),
    ).toEqual(["dashboard", "tasks"]);
    expect(sanitizeUserModules(["bogus"])).toEqual([]);
    expect(sanitizeUserModules("dashboard")).toEqual([]);
  });
});