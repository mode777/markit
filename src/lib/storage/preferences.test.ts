import { beforeEach, describe, expect, it } from "vitest";
import {
  defaultPreferences,
  preferencesStorageKey,
  readPreferences,
  writePreferences,
} from "./preferences";

describe("preference storage", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("returns defaults when nothing is stored", () => {
    expect(readPreferences()).toEqual(defaultPreferences);
  });

  it("round-trips valid preferences", () => {
    writePreferences({ textSize: 21, lineHeight: 1.85 });
    expect(readPreferences()).toEqual({ textSize: 21, lineHeight: 1.85 });
  });

  it("clamps text size and normalizes line height", () => {
    writePreferences({ textSize: 50, lineHeight: 1.2 });
    expect(readPreferences()).toEqual({
      textSize: 23,
      lineHeight: defaultPreferences.lineHeight,
    });
  });

  it("clears corrupt preference data", () => {
    window.localStorage.setItem(preferencesStorageKey, "{bad");
    expect(readPreferences()).toEqual(defaultPreferences);
    expect(window.localStorage.getItem(preferencesStorageKey)).toBeNull();
  });
});
