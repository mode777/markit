import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { LsEntry } from "@stratofold/client";

export const listingCacheDbName = "markit-listings";
export const maxCachedListings = 100;

export type CachedListing = {
  key: string;
  vdirId: string;
  path: string;
  entries: LsEntry[];
  cachedAt: number;
  lastAccessedAt: number;
};

type ListingDatabase = DBSchema & {
  listings: {
    key: string;
    value: CachedListing;
    indexes: {
      "by-vdir": string;
      "by-last-accessed": number;
    };
  };
};

let dbPromise: Promise<IDBPDatabase<ListingDatabase>> | null = null;

function db(): Promise<IDBPDatabase<ListingDatabase>> {
  if (!dbPromise) {
    dbPromise = openDB<ListingDatabase>(listingCacheDbName, 1, {
      upgrade(database) {
        const listings = database.createObjectStore("listings", {
          keyPath: "key",
        });
        listings.createIndex("by-vdir", "vdirId");
        listings.createIndex("by-last-accessed", "lastAccessedAt");
      },
    });
  }
  return dbPromise;
}

export function listingCacheKey(vdirId: string, path: string): string {
  return `${vdirId}\u0000${path}`;
}

async function enforceLimit(
  database: IDBPDatabase<ListingDatabase>,
  keepKey: string,
): Promise<void> {
  const listings = (await database.getAll("listings")).sort(
    (left, right) => right.lastAccessedAt - left.lastAccessedAt,
  );
  let count = 1;

  for (const listing of listings) {
    if (listing.key === keepKey) continue;
    if (count >= maxCachedListings) {
      await database.delete("listings", listing.key);
      continue;
    }
    count += 1;
  }
}

export async function cacheListing({
  vdirId,
  path,
  entries,
}: {
  vdirId: string;
  path: string;
  entries: LsEntry[];
}): Promise<boolean> {
  try {
    const database = await db();
    const key = listingCacheKey(vdirId, path);
    const now = Date.now();
    await database.put("listings", {
      key,
      vdirId,
      path,
      entries,
      cachedAt: now,
      lastAccessedAt: now,
    });
    await enforceLimit(database, key);
    return true;
  } catch {
    return false;
  }
}

export async function readCachedListing(
  vdirId: string,
  path: string,
): Promise<CachedListing | null> {
  try {
    const database = await db();
    const key = listingCacheKey(vdirId, path);
    const cached = await database.get("listings", key);
    if (!cached) return null;
    const touched = { ...cached, lastAccessedAt: Date.now() };
    await database.put("listings", touched);
    return touched;
  } catch {
    return null;
  }
}

export async function clearVdirListings(vdirId: string): Promise<void> {
  try {
    const database = await db();
    const transaction = database.transaction("listings", "readwrite");
    const index = transaction.store.index("by-vdir");
    for await (const cursor of index.iterate(vdirId)) {
      await cursor.delete();
    }
    await transaction.done;
  } catch {
    // Best-effort; disconnect still removes the credential.
  }
}

export async function resetListingCacheForTests(): Promise<void> {
  if (dbPromise) {
    const database = await dbPromise;
    database.close();
    dbPromise = null;
  }
  await new Promise<void>((resolve) => {
    const request = indexedDB.deleteDatabase(listingCacheDbName);
    request.onsuccess = () => resolve();
    request.onerror = () => resolve();
    request.onblocked = () => resolve();
  });
}
