import { readingStateStorageKey } from "./connection";

const MAX_ENTRIES = 200;

type ProgressMap = Record<string, number>;

function clamp(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function readMap(storage: Storage): ProgressMap {
  const raw = storage.getItem(readingStateStorageKey);
  if (raw === null) return {};

  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      return {};
    }

    const result: ProgressMap = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === "number" && Number.isFinite(value)) {
        result[key] = clamp(value);
      }
    }
    return result;
  } catch {
    storage.removeItem(readingStateStorageKey);
    return {};
  }
}

function writeMap(map: ProgressMap, storage: Storage): void {
  const entries = Object.entries(map);
  const bounded =
    entries.length > MAX_ENTRIES ? entries.slice(-MAX_ENTRIES) : entries;
  storage.setItem(readingStateStorageKey, JSON.stringify(Object.fromEntries(bounded)));
}

export function progressKey(vdirId: string, path: string): string {
  return `${vdirId}\u0000${path}`;
}

export function readProgress(key: string, storage: Storage = window.localStorage): number {
  const value = readMap(storage)[key];
  return typeof value === "number" ? clamp(value) : 0;
}

export function writeProgress(
  key: string,
  ratio: number,
  storage: Storage = window.localStorage,
): void {
  const map = readMap(storage);
  map[key] = clamp(ratio);
  writeMap(map, storage);
}
