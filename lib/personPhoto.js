import Employee from "@/models/Employee";
import User from "@/models/User";

/**
 * Fields like `paymentTo`, `requestedBy`, `approvedBy`, `authorizedBy` (on
 * FundRequest / PaymentInfo) and `owner` (on ReceivableInfo) are stored as
 * plain display-name strings rather than references. To show the matching
 * employee/user photo next to these names in the UI, we build a name ->
 * photo lookup map per organization (from both the Employee and User
 * collections, since either can be the source of a name shown in these
 * fields) and attach a `<field>Photo` property alongside each name field.
 *
 * This is purely additive: existing fields/values are left untouched, so it
 * does not change any existing behavior — it only adds extra data the UI can
 * optionally render as an avatar.
 */

function normalizeName(name) {
  return (name || "").toString().trim().toLowerCase();
}

/**
 * Build a normalized-name -> photo-filename map for everyone in an org.
 * Returns `null` for a matched person with no uploaded photo (so callers can
 * still tell "matched, no photo" apart from "no match at all" if needed —
 * both simply fall back to the default avatar in the UI).
 */
export async function buildPersonPhotoMap(orgId) {
  const map = new Map();
  if (!orgId) return map;

  const [employees, users] = await Promise.all([
    Employee.find({ orgId }).select("name photo").lean(),
    User.find({ orgId }).select("employeeName photo").lean(),
  ]);

  // Users are added first, Employee records are added second so that when
  // both exist for the same name, the Employee record's photo (the
  // organization's primary personnel record) wins.
  for (const u of users) {
    const key = normalizeName(u.employeeName);
    if (!key) continue;
    map.set(key, u.photo || null);
  }

  for (const e of employees) {
    const key = normalizeName(e.name);
    if (!key) continue;
    map.set(key, e.photo || null);
  }

  return map;
}

export function lookupPersonPhoto(map, name) {
  if (!map || !name) return null;
  const key = normalizeName(name);
  if (!map.has(key)) return null;
  return map.get(key) || null;
}

/**
 * Mutates (and returns) a plain record object, adding `<field>Photo` for
 * every field name provided, e.g. attachPersonPhotos(record, map,
 * ["requestedBy", "approvedBy"]) sets record.requestedByPhoto and
 * record.approvedByPhoto.
 *
 * Also sets `<field>IsPerson` — true only when the name matched a real
 * Employee/User record. This lets the UI tell an actual person (who should
 * get an avatar, even the default one) apart from something like a Client
 * name in the `paymentTo` field, which should never get a "person" avatar
 * even though it's a name string in the same field.
 */
export function attachPersonPhotos(record, map, fieldNames) {
  if (!record) return record;
  for (const field of fieldNames) {
    const name = record[field];
    const key = normalizeName(name);
    const matched = !!key && map.has(key);
    record[`${field}Photo`] = matched ? map.get(key) || null : null;
    record[`${field}IsPerson`] = matched;
  }
  return record;
}

/**
 * Same as attachPersonPhotos but for an array of records (e.g. list/search
 * API results). Accepts mongoose documents or plain objects; always returns
 * plain objects.
 */
export function attachPersonPhotosToList(records, map, fieldNames) {
  return (records || []).map((record) => {
    const plain = typeof record?.toObject === "function" ? record.toObject() : { ...record };
    return attachPersonPhotos(plain, map, fieldNames);
  });
}

export const FUND_REQUEST_PERSON_FIELDS = [
  "paymentTo",
  "requestedBy",
  "approvedBy",
  "authorizedBy",
  "rejectedBy",
];

export const RECEIVABLE_PERSON_FIELDS = ["owner"];
export const TENDER_PERSON_FIELDS = ["owner", "tenderManager", "tenderOwner", "scm"];
export const WORK_ORDER_PERSON_FIELDS = ["projectManager", "scm"];
