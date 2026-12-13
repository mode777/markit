import { describe, expect, it } from "vitest";
import { resolveDocumentLink } from "./links";

describe("resolveDocumentLink", () => {
  it("resolves a sibling Markdown document", () => {
    expect(resolveDocumentLink("Journal/note.md", "other.md")).toEqual({
      kind: "read",
      path: "Journal/other.md",
    });
  });

  it("resolves parent and root-relative paths", () => {
    expect(resolveDocumentLink("Journal/2026/note.md", "../other.md")).toEqual({
      kind: "read",
      path: "Journal/other.md",
    });
    expect(resolveDocumentLink("Journal/note.md", "/Essays/next.md")).toEqual({
      kind: "read",
      path: "Essays/next.md",
    });
  });

  it("routes non-Markdown targets to the library", () => {
    expect(resolveDocumentLink("Journal/note.md", "assets")).toEqual({
      kind: "browse",
      path: "Journal/assets",
    });
  });

  it("ignores fragments and empty links", () => {
    expect(resolveDocumentLink("Journal/note.md", "#section")).toBeNull();
    expect(resolveDocumentLink("Journal/note.md", "")).toBeNull();
  });

  it("strips query and fragment from a Markdown target", () => {
    expect(
      resolveDocumentLink("Journal/note.md", "other.md?x=1#section"),
    ).toEqual({ kind: "read", path: "Journal/other.md" });
  });
});
