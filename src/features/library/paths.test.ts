import { describe, expect, it } from "vitest";
import {
  breadcrumbs,
  browseHref,
  displayTitle,
  isMarkdownFile,
  joinVirtualPath,
  lastPathSegment,
  normalizeVirtualPath,
  parentVirtualPath,
  readHref,
} from "./paths";

describe("library paths", () => {
  it("normalizes empty segments without resolving traversals", () => {
    expect(normalizeVirtualPath("/Journal//2026/")).toBe("Journal/2026");
    expect(normalizeVirtualPath("../outside")).toBe("../outside");
  });

  it("derives parent, last segment, and joined paths", () => {
    expect(parentVirtualPath("Journal/2026")).toBe("Journal");
    expect(parentVirtualPath("Journal")).toBe("");
    expect(lastPathSegment("Journal/2026")).toBe("2026");
    expect(joinVirtualPath("Journal", "2026")).toBe("Journal/2026");
    expect(joinVirtualPath("", "Journal")).toBe("Journal");
  });

  it("accepts only markdown extensions", () => {
    expect(isMarkdownFile("note.md")).toBe(true);
    expect(isMarkdownFile("NOTE.MD")).toBe(true);
    expect(isMarkdownFile("note.markdown")).toBe(true);
    expect(isMarkdownFile("note.txt")).toBe(false);
  });

  it("builds encoded browse and read links", () => {
    expect(browseHref("")).toBe("/browse");
    expect(browseHref("Journal/Notes #1")).toBe(
      "/browse?path=Journal%2FNotes%20%231",
    );
    expect(readHref("Journal/Why?.md")).toBe(
      "/read?path=Journal%2FWhy%3F.md",
    );
  });

  it("builds a root-first breadcrumb trail", () => {
    expect(breadcrumbs("Journal/2026", "Vault")).toEqual([
      { label: "Vault", path: "" },
      { label: "Journal", path: "Journal" },
      { label: "2026", path: "Journal/2026" },
    ]);
  });

  it("removes markdown extensions for display", () => {
    expect(displayTitle("note.md")).toBe("note");
    expect(displayTitle("note.markdown")).toBe("note");
    expect(displayTitle("note.txt")).toBe("note.txt");
  });
});
