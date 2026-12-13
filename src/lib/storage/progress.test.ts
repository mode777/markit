import { beforeEach, describe, expect, it } from "vitest";
import {
  progressKey,
  readProgress,
  writeProgress,
} from "./progress";
import {
  readLibraryScroll,
  writeLibraryScroll,
} from "./libraryScroll";
import {
  libraryScrollStorageKey,
  readingStateStorageKey,
} from "./connection";

describe("progress storage", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it("round-trips a clamped per-document ratio", () => {
    const key = progressKey("vdir-1", "Journal/note.md");
    writeProgress(key, 0.42);
    expect(readProgress(key)).toBe(0.42);

    writeProgress(key, 2);
    expect(readProgress(key)).toBe(1);

    writeProgress(key, -1);
    expect(readProgress(key)).toBe(0);
  });

  it("returns zero for an unknown document", () => {
    expect(readProgress(progressKey("vdir-1", "missing.md"))).toBe(0);
  });

  it("clears corrupt progress data on read", () => {
    window.localStorage.setItem(readingStateStorageKey, "{bad");
    expect(readProgress("anything")).toBe(0);
    expect(window.localStorage.getItem(readingStateStorageKey)).toBeNull();
  });
});

describe("library scroll storage", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it("round-trips a folder offset", () => {
    writeLibraryScroll("vdir-1", "Journal", 120);
    expect(readLibraryScroll("vdir-1", "Journal")).toBe(120);
    expect(readLibraryScroll("vdir-1", "Other")).toBe(0);
  });

  it("clears corrupt scroll data on read", () => {
    window.sessionStorage.setItem(libraryScrollStorageKey, "{bad");
    expect(readLibraryScroll("vdir-1", "Journal")).toBe(0);
    expect(window.sessionStorage.getItem(libraryScrollStorageKey)).toBeNull();
  });
});
