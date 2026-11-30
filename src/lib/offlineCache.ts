/**
 * Lightweight IndexedDB cache for instant 0ms chapter question opening & offline resilience.
 * Stores up to MAX_ENTRIES most-recently-opened packs with automatic background expiry.
 */
const DB_NAME = "prepplatform_offline_packs_v29";
const STORE_NAME = "question_packs";
const MAX_ENTRIES = 16;
const TTL_MS = 7 * 24 * 60 * 60 * 1000;

interface CachedPack<T = unknown> {
  key: string;
  updatedAt: number;
  payload: T;
}

let hasCleanedLegacyDbs = false;
function purgeLegacyDatabases(): void {
  if (hasCleanedLegacyDbs || typeof window === "undefined" || !("indexedDB" in window)) return;
  hasCleanedLegacyDbs = true;
  try {
    for (let v = 1; v <= 28; v++) {
      window.indexedDB.deleteDatabase(`prepplatform_offline_packs_v${v}`);
    }
  } catch {
    // Ignore cleanup failures
  }
}

function openPackDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return Promise.resolve(null);
  }
  purgeLegacyDatabases();
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: "key" });
          store.createIndex("updatedAt", "updatedAt", { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function readOfflinePack<T>(key: string): Promise<T | null> {
  const db = await openPackDb();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => {
        const record = req.result as CachedPack<T> | undefined;
        if (!record || Date.now() - record.updatedAt > TTL_MS) {
          resolve(null);
          return;
        }
        resolve(record.payload);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function writeOfflinePack<T>(key: string, payload: T): Promise<void> {
  const db = await openPackDb();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.put({
        key,
        updatedAt: Date.now(),
        payload,
      } satisfies CachedPack<T>);

      // Trim oldest entries if store exceeds MAX_ENTRIES
      const index = store.index("updatedAt");
      const allReq = index.getAllKeys();
      allReq.onsuccess = () => {
        const keys = allReq.result;
        if (keys.length > MAX_ENTRIES) {
          const toDelete = keys.slice(0, keys.length - MAX_ENTRIES);
          toDelete.forEach((oldKey) => store.delete(oldKey));
        }
      };

      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
