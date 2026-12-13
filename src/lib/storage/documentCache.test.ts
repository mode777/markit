import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  cacheDocument,
  clearVdirDocuments,
  documentCacheKey,
  maxCachedDocuments,
  readCachedDocument,
  resetDocumentCacheForTests,
} from "./documentCache";

describe("document cache", () => {
  beforeEach(async () => {
    await resetDocumentCacheForTests();
  });

  it("round-trips a document per vdir and path", async () => {
    await cacheDocument({
      vdirId: "vdir-1",
      path: "Journal/note.md",
      text: "Some ==marked== text.",
      version: "v1",
    });

    const cached = await readCachedDocument("vdir-1", "Journal/note.md");
    expect(cached?.text).toBe("Some ==marked== text.");
    expect(cached?.version).toBe("v1");
    expect(await readCachedDocument("vdir-2", "Journal/note.md")).toBeNull();
    expect(documentCacheKey("vdir-1", "Journal/note.md")).toContain("vdir-1");
  });

  it("evicts the least recently opened document at the cap", async () => {
    let now = 1_000;
    const clock = vi
      .spyOn(Date, "now")
      .mockImplementation(() => (now += 10));

    try {
      for (let index = 0; index < maxCachedDocuments + 1; index += 1) {
        await cacheDocument({
          vdirId: "vdir-1",
          path: `note-${index}.md`,
          text: `note ${index}`,
          version: "v1",
        });
      }
    } finally {
      clock.mockRestore();
    }

    expect(await readCachedDocument("vdir-1", "note-0.md")).toBeNull();
    expect(
      await readCachedDocument("vdir-1", `note-${maxCachedDocuments}.md`),
    ).not.toBeNull();
  });

  it("clears only the requested vdir", async () => {
    await cacheDocument({
      vdirId: "vdir-1",
      path: "a.md",
      text: "a",
      version: "v1",
    });
    await cacheDocument({
      vdirId: "vdir-2",
      path: "b.md",
      text: "b",
      version: "v1",
    });

    await clearVdirDocuments("vdir-1");

    expect(await readCachedDocument("vdir-1", "a.md")).toBeNull();
    expect(await readCachedDocument("vdir-2", "b.md")).not.toBeNull();
  });
});
