// Browser-side storage for the files attached to a half-filled "create" form.
//
// localStorage cannot hold files, so they are kept in IndexedDB, under the same
// key as the form's text draft (see lib/formDraft.ts). Nothing is sent to the
// server. Every function resolves quietly when IndexedDB is unavailable, so a
// draft simply comes back without its files in that case.

const DB_NAME = "gaar-form-draft-files";
const STORE = "files";

type StoredFile = {
  name: string;
  type: string;
  lastModified: number;
  blob: Blob;
};

function openDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !window.indexedDB) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(STORE)) {
          request.result.createObjectStore(STORE);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function finish(tx: IDBTransaction): Promise<boolean> {
  return new Promise((resolve) => {
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => resolve(false);
    tx.onabort = () => resolve(false);
  });
}

/** Stores the files for a draft. An empty list removes any stored files. */
export async function saveDraftFiles(key: string, files: File[]): Promise<boolean> {
  if (files.length === 0) return clearDraftFiles(key);
  const db = await openDb();
  if (!db) return false;
  try {
    const tx = db.transaction(STORE, "readwrite");
    const payload: StoredFile[] = files.map((file) => ({
      name: file.name,
      type: file.type,
      lastModified: file.lastModified,
      blob: file,
    }));
    tx.objectStore(STORE).put(payload, key);
    return await finish(tx);
  } catch {
    return false;
  } finally {
    db.close();
  }
}

/** Returns the files stored for a draft (an empty list if there are none). */
export async function loadDraftFiles(key: string): Promise<File[]> {
  const db = await openDb();
  if (!db) return [];
  try {
    const stored = await new Promise<StoredFile[] | undefined>((resolve) => {
      const request = db.transaction(STORE, "readonly").objectStore(STORE).get(key);
      request.onsuccess = () => resolve(request.result as StoredFile[] | undefined);
      request.onerror = () => resolve(undefined);
    });
    if (!Array.isArray(stored)) return [];
    return stored
      .filter((item) => item && item.blob)
      .map(
        (item) =>
          new File([item.blob], item.name, {
            type: item.type,
            lastModified: item.lastModified,
          }),
      );
  } catch {
    return [];
  } finally {
    db.close();
  }
}

export async function clearDraftFiles(key: string): Promise<boolean> {
  const db = await openDb();
  if (!db) return false;
  try {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(key);
    return await finish(tx);
  } catch {
    return false;
  } finally {
    db.close();
  }
}