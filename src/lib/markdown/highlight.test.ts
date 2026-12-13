import { describe, expect, it } from "vitest";
import { splitHighlights } from "./highlight";

describe("splitHighlights", () => {
  it("returns one plain run without markers", () => {
    expect(splitHighlights("plain", 10)).toEqual([
      { kind: "text", value: "plain", start: 10, end: 15 },
    ]);
  });

  it("splits text around a highlight with marker offsets", () => {
    expect(splitHighlights("a ==b== c", 10)).toEqual([
      { kind: "text", value: "a ", start: 10, end: 12 },
      {
        kind: "highlight",
        value: "b",
        start: 12,
        end: 17,
        markerStart: 12,
        markerEnd: 17,
        contentStart: 14,
        contentEnd: 15,
      },
      { kind: "text", value: " c", start: 17, end: 19 },
    ]);
  });

  it("supports multiple highlights", () => {
    const segments = splitHighlights("==a== and ==b==", 0);
    expect(segments.filter((segment) => segment.kind === "highlight")).toHaveLength(
      2,
    );
    expect(segments.map((segment) => segment.value)).toEqual(["a", " and ", "b"]);
  });

  it("ignores an escaped opener and unmatched markers", () => {
    expect(splitHighlights("\\==a== ==b", 0)).toEqual([
      { kind: "text", value: "\\==a== ==b", start: 0, end: 10 },
    ]);
  });
});
