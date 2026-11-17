// Browser-side storage for half-filled "create" forms (Fund Request, Receivable,
// Work Order, Tender).
//
// A draft is NOT a record: nothing is sent to the server. It only remembers what
// was typed so the form can be restored the next time it is opened. It is kept
// per organisation and per signed-in user, so two people sharing a browser never
// see each other's drafts. Attached files cannot be stored in a draft.
const PREFIX = "gaar:form-draft:v1:";

export type StoredDraft<T> = { values: T; savedAt: string };

export function draftKey(module: string, orgId: string, userId: string) {
  return `${PREFIX}${orgId}:${userId}:${module}`;
}

export function loadDraft<T>(key: string): StoredDraft<T> | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || !("values" in parsed)) return null;
    return parsed as StoredDraft<T>;
  } catch {
    return null;
  }
}

// Returns false when the browser refused to store it (private mode / quota).
export function saveDraft<T>(key: string, values: T): boolean {
  if (typeof window === "undefined") return false;
  try {
    const payload: StoredDraft<T> = { values, savedAt: new Date().toISOString() };
    window.localStorage.setItem(key, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function clearDraft(key: string) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Nothing to clear if storage is unavailable.
  }
}