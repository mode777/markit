import { openDB, type DBSchema, type IDBPDatabase } from "idb";

export const documentCacheDbName = "markit-offline";
export const maxCachedDocuments = 50;
export const maxCachedDocumentBytes = 25 * 1024 * 1024;

export type CachedDocument = {
  key: string;
  vdirId: string;
  path: string;
  text: string;
  version: string;
  cachedAt: number;
  lastOpenedAt: number;
  size: number;
};

type MarkItDatabase = DBSchema & {
  documents: {
    key: string;
    value: CachedDocument;
    indexes: {
      "by-vdir": string;
      "by-last-opened": number;
    };
  };
};

let dbPromise: Promise<IDBPDatabase<MarkItDatabase>> | null = null;

function db(): Promise<IDBPDatabase<MarkItDatabase>> {
  if (!dbPromise) {
    dbPromise = openDB<MarkItDatabase>(documentCacheDbName, 1, {
      upgrade(database) {
        const documents = database.createObjectStore("documents", {
          keyPath: "key",
        });
        documents.createIndex("by-vdir", "vdirId");
        documents.createIndex("by-last-opened", "lastOpenedAt");
      },
    });
  }
  return dbPromise;
}

export function documentCacheKey(vdirId: string, path: string): string {
  return `${vdirId}\u0000${path}`;
}

function sizeOf(text: string): number {
  return new TextEncoder().encode(text).byteLength;
}

async function enforceLimits(
  database: IDBPDatabase<MarkItDatabase>,
  keepKey: string,
): Promise<void> {
  const documents = (await database.getAll("documents")).sort(
    (left, right) => right.lastOpenedAt - left.lastOpenedAt,
  );
  const kept = documents.find((document) => document.key === keepKey);
  let bytes = kept?.size ?? 0;
  let count = 1;

  for (const document of documents) {
    if (document.key === keepKey) continue;
    if (count >= maxCachedDocuments || bytes + document.size > maxCachedDocumentBytes) {
      await database.delete("documents", document.key);
      continue;
    }
    bytes += document.size;
    count += 1;
  }
}

export async function cacheDocument({
  vdirId,
  path,
  text,
  version,
}: {
  vdirId: string;
  path: string;
  text: string;
  version: string;
}): Promise<boolean> {
  const size = sizeOf(text);
  if (size > maxCachedDocumentBytes) return false;

  try {
    const database = await db();
    const now = Date.now();
    const key = documentCacheKey(vdirId, path);
    await database.put("documents", {
      key,
      vdirId,
      path,
      text,
      version,
      cachedAt: now,
      lastOpenedAt: now,
      size,
    });
    await enforceLimits(database, key);
    return true;
  } catch {
    return false;
  }
}

export async function readCachedDocument(
  vdirId: string,
  path: string,
): Promise<CachedDocument | null> {
  try {
    const database = await db();
    const key = documentCacheKey(vdirId, path);
    const cached = await database.get("documents", key);
    if (!cached) return null;
    const touched = { ...cached, lastOpenedAt: Date.now() };
    await database.put("documents", touched);
    return touched;
  } catch {
    return null;
  }
}

export async function clearVdirDocuments(vdirId: string): Promise<void> {
  try {
    const database = await db();
    const transaction = database.transaction("documents", "readwrite");
    const index = transaction.store.index("by-vdir");
    for await (const cursor of index.iterate(vdirId)) {
      await cursor.delete();
    }
    await transaction.done;
  } catch {
    // Clearing is best-effort; disconnect still removes the credential.
  }
}

export async function resetDocumentCacheForTests(): Promise<void> {
  if (dbPromise) {
    const database = await dbPromise;
    database.close();
    dbPromise = null;
  }
  await new Promise<void>((resolve) => {
    const request = indexedDB.deleteDatabase(documentCacheDbName);
    request.onsuccess = () => resolve();
    request.onerror = () => resolve();
    request.onblocked = () => resolve();
  });
}
