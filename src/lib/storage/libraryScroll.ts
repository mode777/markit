import { libraryScrollStorageKey } from "./connection";

function readMap(storage: Storage): Record<string, number> {
  const raw = storage.getItem(libraryScrollStorageKey);
  if (raw === null) return {};

  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      return {};
    }

    const result: Record<string, number> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === "number" && Number.isFinite(value) && value >= 0) {
        result[key] = value;
      }
    }
    return result;
  } catch {
    storage.removeItem(libraryScrollStorageKey);
    return {};
  }
}

function key(vdirId: string, path: string): string {
  return `${vdirId}\u0000${path}`;
}

export function readLibraryScroll(
  vdirId: string,
  path: string,
  storage: Storage = window.sessionStorage,
): number {
  const value = readMap(storage)[key(vdirId, path)];
  return typeof value === "number" ? value : 0;
}

export function writeLibraryScroll(
  vdirId: string,
  path: string,
  offset: number,
  storage: Storage = window.sessionStorage,
): void {
  const map = readMap(storage);
  map[key(vdirId, path)] = Math.max(0, offset);
  storage.setItem(libraryScrollStorageKey, JSON.stringify(map));
}
