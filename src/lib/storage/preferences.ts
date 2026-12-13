export const preferencesStorageKey = "markit.prefs.v1";

export const TEXT_SIZE_MIN = 17;
export const TEXT_SIZE_MAX = 23;
export const TEXT_SIZE_DEFAULT = 19;

export const LINE_HEIGHTS = [1.45, 1.65, 1.85] as const;

export type ReadingPreferences = {
  textSize: number;
  lineHeight: number;
};

export const defaultPreferences: ReadingPreferences = {
  textSize: TEXT_SIZE_DEFAULT,
  lineHeight: 1.65,
};

export function clampTextSize(value: number): number {
  if (!Number.isFinite(value)) return TEXT_SIZE_DEFAULT;
  return Math.min(TEXT_SIZE_MAX, Math.max(TEXT_SIZE_MIN, Math.round(value)));
}

export function normalizeLineHeight(value: number): number {
  return LINE_HEIGHTS.includes(value as (typeof LINE_HEIGHTS)[number])
    ? value
    : defaultPreferences.lineHeight;
}

export function readPreferences(
  storage: Storage = window.localStorage,
): ReadingPreferences {
  const raw = storage.getItem(preferencesStorageKey);
  if (raw === null) return { ...defaultPreferences };

  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      return { ...defaultPreferences };
    }

    const record = parsed as Record<string, unknown>;
    return {
      textSize:
        typeof record.textSize === "number"
          ? clampTextSize(record.textSize)
          : defaultPreferences.textSize,
      lineHeight:
        typeof record.lineHeight === "number"
          ? normalizeLineHeight(record.lineHeight)
          : defaultPreferences.lineHeight,
    };
  } catch {
    storage.removeItem(preferencesStorageKey);
    return { ...defaultPreferences };
  }
}

export function writePreferences(
  preferences: ReadingPreferences,
  storage: Storage = window.localStorage,
): void {
  storage.setItem(
    preferencesStorageKey,
    JSON.stringify({
      textSize: clampTextSize(preferences.textSize),
      lineHeight: normalizeLineHeight(preferences.lineHeight),
    }),
  );
}
