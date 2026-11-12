"use client";

import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { useSession } from "next-auth/react";

// Drop-in replacement for useState that remembers its value for the current
// browser tab (sessionStorage) and per signed-in user.
//
// Used by the list pages (page number, rows per page, search, sort, filters) so
// that opening a record and coming back - with the Back button, the browser's
// back button, Cancel, or after saving - returns to the same page of the same
// list instead of resetting to page 1. The value is cleared when the tab is
// closed, and it is never shared between two different users of the same tab.
const STORAGE_PREFIX = "gaar:list-state:";

function storageKey(userId: string, key: string) {
  return `${STORAGE_PREFIX}${userId}:${key}`;
}

function readValue<T>(fullKey: string, initial: T): T {
  if (typeof window === "undefined") return initial;
  try {
    const raw = window.sessionStorage.getItem(fullKey);
    return raw === null ? initial : (JSON.parse(raw) as T);
  } catch {
    return initial;
  }
}

export function usePersistedState<T>(key: string, initial: T): [T, Dispatch<SetStateAction<T>>] {
  const { data: session } = useSession();
  const userId = session?.user?.id ?? session?.user?.username ?? "anon";
  const fullKey = storageKey(String(userId), key);

  const [value, setValue] = useState<T>(() => readValue(fullKey, initial));

  useEffect(() => {
    try {
      window.sessionStorage.setItem(fullKey, JSON.stringify(value));
    } catch {
      // Storage unavailable (private mode / quota) - the list just won't be remembered.
    }
  }, [fullKey, value]);

  return [value, setValue];
}