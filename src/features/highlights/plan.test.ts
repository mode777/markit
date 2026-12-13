import { describe, expect, it } from "vitest";
import {
  applyHighlightPlan,
  applyHighlightRanges,
  applyHighlightRangesSafely,
  collectHighlightSpans,
  HighlightPlanError,
  planHighlight,
  prepareHighlight,
} from "./plan";

function groupsOf(source: string, ranges: { start: number; end: number }[]) {
  const plan = planHighlight(source, ranges);
  if (plan.kind === "unchanged") return [];
  return plan.groups.map((group) => ({
    text: source.slice(group.start, group.end),
    markers: group.markers.length,
  }));
}

describe("planHighlight", () => {
  it("returns unchanged without ranges", () => {
    expect(planHighlight("plain", [])).toEqual({ kind: "unchanged" });
  });

  it("plans one group for a fresh range", () => {
    expect(groupsOf("Hello world", [{ start: 6, end: 11 }])).toEqual([
      { text: "world", markers: 0 },
    ]);
    expect(applyHighlightRanges("Hello world", [{ start: 6, end: 11 }])).toBe(
      "Hello ==world==",
    );
  });

  it("finds highlight spans in the source", () => {
    expect(collectHighlightSpans("A ==one== and ==two==")).toMatchObject([
      { markerStart: 2, markerEnd: 9, contentStart: 4, contentEnd: 7 },
      { markerStart: 14, markerEnd: 21, contentStart: 16, contentEnd: 19 },
    ]);
  });

  it("leaves a selection inside an existing highlight unchanged", () => {
    expect(groupsOf("A ==marked== word", [{ start: 4, end: 7 }])).toEqual([]);
  });

  it("expands over the right edge of an existing highlight", () => {
    expect(
      applyHighlightRanges("A ==marked== word", [{ start: 7, end: 17 }]),
    ).toBe("A ==marked word==");
  });

  it("leaves a highlight alone when whitespace separates it", () => {
    expect(
      applyHighlightRanges("A ==marked== word", [{ start: 13, end: 17 }]),
    ).toBe("A ==marked== ==word==");
  });

  it("merges a range that spans two highlights", () => {
    const source = "A ==one== and ==two== end.";
    expect(
      applyHighlightRanges(source, [{ start: 4, end: 19 }]),
    ).toBe("A ==one and two== end.");
  });

  it("merges nested highlights into one mark", () => {
    const source = "A ==outer ==inner== end==.";
    expect(
      applyHighlightRanges(source, [{ start: 12, end: 17 }]),
    ).toBe("A ==outer inner end==.");
  });

  it("merges a highlight that contains inline formatting", () => {
    const source = "A ==critical **method** here== end.";
    expect(
      applyHighlightRanges(source, [{ start: 4, end: 34 }]),
    ).toBe("A ==critical **method** here end==.");
  });

  it("merges a new range that starts exactly after a highlight", () => {
    expect(applyHighlightRanges("==a==b", [{ start: 5, end: 6 }])).toBe(
      "==ab==",
    );
  });

  it("merges a new range that ends exactly before a highlight", () => {
    expect(applyHighlightRanges("a==b==", [{ start: 0, end: 1 }])).toBe(
      "==ab==",
    );
  });

  it("keeps separate groups separate", () => {
    const source = "One.\n\nTwo.";
    expect(
      planHighlight(source, [
        { start: 0, end: 4 },
        { start: 6, end: 10 },
      ]),
    ).toMatchObject({
      kind: "write",
      groups: [{ start: 0, end: 4 }, { start: 6, end: 10 }],
    });
    expect(
      applyHighlightRanges(source, [
        { start: 0, end: 4 },
        { start: 6, end: 10 },
      ]),
    ).toBe("==One.==\n\n==Two.==");
  });

  it("skips a group that is already highlighted", () => {
    const source = "==One.==\n\nTwo.";
    const plan = planHighlight(source, [
      { start: 2, end: 6 },
      { start: 10, end: 13 },
    ]);

    expect(plan).toMatchObject({
      kind: "write",
      groups: [{ start: 10, end: 13 }],
    });
    expect(
      applyHighlightRanges(source, [
        { start: 2, end: 6 },
        { start: 10, end: 13 },
      ]),
    ).toBe("==One.==\n\n==Two==.");
  });

  it("preserves CRLF and unrelated bytes", () => {
    const source = "first\r\nsecond";
    expect(
      applyHighlightRanges(source, [{ start: 7, end: 13 }]),
    ).toBe("first\r\n==second==");
  });

  it("refuses invalid ranges", () => {
    expect(() => planHighlight("abc", [{ start: 3, end: 3 }])).toThrow(
      HighlightPlanError,
    );
    expect(() => planHighlight("abc", [{ start: 0, end: 9 }])).toThrow(
      HighlightPlanError,
    );
  });

  it("refuses a range whose markers would not parse", () => {
    const source = "a\\*b";
    expect(() =>
      applyHighlightRanges(source, [{ start: 1, end: 3 }]),
    ).toThrow(HighlightPlanError);
  });

  it("verifies inserted marker offsets", () => {
    const source = "==a==b";
    const plan = planHighlight(source, [{ start: 5, end: 6 }]);
    expect(applyHighlightPlan(source, plan)).toBe("==ab==");
  });
});

describe("prepareHighlight", () => {
  const bold = "Treat the spec as a **change contract**, not as the source.";

  it("splits a selection that starts inside bold", () => {
    const prepared = prepareHighlight(bold, [
      { start: bold.indexOf("change"), end: bold.indexOf("source") + 6 },
    ]);

    expect(prepared.ranges).toHaveLength(2);
    expect(prepared.next).toBe(
      "Treat the spec as a **==change contract==**==, not as the source==.",
    );
  });

  it("splits a selection that ends inside bold", () => {
    const prepared = prepareHighlight(bold, [
      { start: 0, end: bold.indexOf("contract") + "contract".length },
    ]);

    expect(prepared.ranges).toHaveLength(2);
    expect(prepared.next).toBe(
      "==Treat the spec as a== **==change contract==**, not as the source.",
    );
  });

  it("keeps a selection containing the whole bold run as one range", () => {
    const prepared = prepareHighlight(bold, [
      { start: 0, end: bold.indexOf("source") + 6 },
    ]);

    expect(prepared.ranges).toHaveLength(1);
    expect(prepared.next).toBe(
      "==Treat the spec as a **change contract**, not as the source==.",
    );
  });

  it("splits a selection that leaves a link", () => {
    const source = "A [link text here](https://example.com) after.";
    const prepared = prepareHighlight(source, [
      {
        start: source.indexOf("link"),
        end: source.indexOf("after") + "after".length,
      },
    ]);

    expect(prepared.ranges).toHaveLength(2);
    expect(prepared.next).toBe(
      "A [==link text here==](https://example.com) ==after==.",
    );
  });

  it("matches the plain applier when no split is needed", () => {
    const source = "One.\n\nTwo.";
    const ranges = [
      { start: 0, end: 4 },
      { start: 6, end: 10 },
    ];

    expect(applyHighlightRangesSafely(source, ranges)).toBe(
      applyHighlightRanges(source, ranges),
    );
  });
});
