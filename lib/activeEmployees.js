import Employee from "@/models/Employee";
import User from "@/models/User";

// An employee / user is treated as inactive when its status is "Inactive"
// (any letter case). Used to hide inactive people from the Task Dashboard and
// from every picker that fetches employee details.
export const INACTIVE_STATUS = /^\s*inactive\s*$/i;

/**
 * empIds / usernames of everybody who is inactive in either the Employee or
 * the User record. An employee's empId is the username of their user account,
 * so one flag on either record hides the person everywhere.
 */
export async function inactiveEmpIds(orgId) {
  const scope = orgId ? { orgId } : {};
  const [fromUsers, fromEmployees] = await Promise.all([
    User.distinct("username", { ...scope, status: INACTIVE_STATUS }),
    Employee.distinct("empId", { ...scope, status: INACTIVE_STATUS }),
  ]);
  return [...new Set([...fromUsers, ...fromEmployees].filter(Boolean))];
}

/**
 * Adds the "not inactive" conditions to an Employee query (mutates + returns it).
 * Call with the same orgId the query is scoped to.
 */
export async function excludeInactiveEmployees(query, orgId) {
  const inactive = await inactiveEmpIds(orgId);
  query.status = { $not: INACTIVE_STATUS };
  if (inactive.length) query.empId = { $nin: inactive };
  return query;
}

/** Same as above, for a User query. */
export async function excludeInactiveUsers(query, orgId) {
  const inactive = await inactiveEmpIds(orgId);
  query.status = { $not: INACTIVE_STATUS };
  if (inactive.length) query.username = { $nin: inactive };
  return query;
}