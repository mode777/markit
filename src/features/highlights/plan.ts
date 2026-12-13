import { parseMarkdown } from "../../lib/markdown/parse";
import { renderedText } from "../../lib/markdown/text";
import type { MarkdownNode } from "../../lib/markdown/types";

export type SourceRange = {
  start: number;
  end: number;
};

/** An existing `==…==` marker pair as it appears in the source. */
export type HighlightSpan = {
  markerStart: number;
  markerEnd: number;
  contentStart: number;
  contentEnd: number;
};

/**
 * A contiguous region to rewrite: existing markers in `markers` are removed and
 * the remaining text between `start` and `end` receives one new marker pair.
 */
export type HighlightGroup = {
  start: number;
  end: number;
  markers: SourceRange[];
};

export type HighlightPlan =
  | { kind: "unchanged" }
  | { kind: "write"; groups: HighlightGroup[] };

export class HighlightPlanError extends Error {
  constructor(message = "This selection can't be mapped safely.") {
    super(message);
    this.name = "HighlightPlanError";
  }
}

function assertRange(source: string, range: SourceRange): void {
  if (
    !Number.isInteger(range.start) ||
    !Number.isInteger(range.end) ||
    range.start < 0 ||
    range.end > source.length ||
    range.start >= range.end
  ) {
    throw new HighlightPlanError();
  }
}

function collectFromRoot(node: MarkdownNode, spans: HighlightSpan[]): void {
  if (node.type === "highlight") {
    const start = node.position?.start.offset;
    const end = node.position?.end.offset;
    if (
      typeof start === "number" &&
      typeof end === "number" &&
      Number.isInteger(start) &&
      Number.isInteger(end) &&
      end - start >= 4
    ) {
      spans.push({
        markerStart: start,
        markerEnd: end,
        contentStart: start + 2,
        contentEnd: end - 2,
      });
    }
  }

  for (const child of node.children ?? []) collectFromRoot(child, spans);
}

function collectSpansFromRoot(root: MarkdownNode): HighlightSpan[] {
  const spans: HighlightSpan[] = [];
  collectFromRoot(root, spans);
  return spans.sort(
    (left, right) =>
      left.markerStart - right.markerStart ||
      right.markerEnd - left.markerEnd,
  );
}

type SourceFacts = {
  spans: HighlightSpan[];
  rendered: string;
};

// Selection mapping re-runs on every selectionchange. The source only changes
// when the reader reloads or a write lands, so one cached analysis is enough.
let sourceCache: { source: string; facts: SourceFacts } | null = null;

function analyzeSource(source: string): SourceFacts {
  if (sourceCache?.source === source) return sourceCache.facts;

  const root = parseMarkdown(source).root;
  const facts: SourceFacts = {
    spans: collectSpansFromRoot(root),
    rendered: renderedText(root),
  };
  sourceCache = { source, facts };
  return facts;
}

export function collectHighlightSpans(source: string): HighlightSpan[] {
  return analyzeSource(source).spans;
}

function mergeRanges(ranges: SourceRange[]): SourceRange[] {
  const merged: SourceRange[] = [];

  for (const range of ranges) {
    const previous = merged[merged.length - 1];
    if (previous && range.start <= previous.end) {
      previous.end = Math.max(previous.end, range.end);
    } else {
      merged.push({ start: range.start, end: range.end });
    }
  }

  return merged;
}

/**
 * Grows a range over every highlight it touches or overlaps, including the
 * markers themselves. Touching counts as overlapping so that a new marker pair
 * immediately next to an old one becomes a single mark instead of `====`.
 */
function expandRange(
  range: SourceRange,
  spans: HighlightSpan[],
): SourceRange {
  let { start, end } = range;
  let changed = true;

  while (changed) {
    changed = false;

    for (const span of spans) {
      if (span.markerEnd < start || span.markerStart > end) continue;

      const nextStart = Math.min(start, span.markerStart);
      const nextEnd = Math.max(end, span.markerEnd);
      if (nextStart !== start || nextEnd !== end) {
        start = nextStart;
        end = nextEnd;
        changed = true;
      }
    }
  }

  return { start, end };
}

/**
 * Turns the selected source ranges into write groups. Overlapping, touching and
 * nested highlights collapse into one highlight per group; a selection that is
 * already covered by an existing mark produces no groups.
 */
export function planHighlight(
  source: string,
  ranges: SourceRange[],
  existingSpans?: HighlightSpan[],
): HighlightPlan {
  if (ranges.length === 0) return { kind: "unchanged" };

  for (const range of ranges) assertRange(source, range);

  const spans = existingSpans ?? analyzeSource(source).spans;
  let groups = mergeRanges(
    [...ranges].sort((left, right) => left.start - right.start),
  );

  let stable = false;
  while (!stable) {
    const expanded = groups.map((group) => expandRange(group, spans));
    const merged = mergeRanges(expanded);
    stable =
      merged.length === groups.length &&
      merged.every(
        (group, index) =>
          group.start === groups[index].start &&
          group.end === groups[index].end,
      );
    groups = merged;
  }

  const writes: HighlightGroup[] = [];
  for (const group of groups) {
    const spansInGroup = spans.filter(
      (span) =>
        span.markerStart >= group.start && span.markerEnd <= group.end,
    );

    const markers = spansInGroup
      .flatMap((span) => [
        { start: span.markerStart, end: span.markerStart + 2 },
        { start: span.markerEnd - 2, end: span.markerEnd },
      ])
      .sort((left, right) => left.start - right.start);

    const unchanged =
      spansInGroup.length === 1 &&
      spansInGroup[0].markerStart === group.start &&
      spansInGroup[0].markerEnd === group.end;

    if (!unchanged) {
      writes.push({ start: group.start, end: group.end, markers });
    }
  }

  return writes.length === 0
    ? { kind: "unchanged" }
    : { kind: "write", groups: writes };
}

function stripMarkers(source: string, group: HighlightGroup): string {
  let cursor = group.start;
  let content = "";

  for (const marker of group.markers) {
    if (marker.start < cursor || marker.end > group.end) {
      throw new HighlightPlanError();
    }
    content += source.slice(cursor, marker.start);
    cursor = marker.end;
  }

  return content + source.slice(cursor, group.end);
}

function buildPlanResult(
  source: string,
  plan: HighlightPlan,
): { next: string; inserted: SourceRange[] } {
  if (plan.kind === "unchanged") {
    return { next: source, inserted: [] };
  }

  let next = "";
  let cursor = 0;
  const inserted: SourceRange[] = [];

  for (const group of plan.groups) {
    assertRange(source, group);
    if (group.start < cursor) throw new HighlightPlanError();

    next += source.slice(cursor, group.start);
    const content = stripMarkers(source, group);
    const start = next.length;
    next += `==${content}==`;
    inserted.push({ start, end: next.length });
    cursor = group.end;
  }

  next += source.slice(cursor);
  return { next, inserted };
}

/**
 * Applies a plan and verifies the result: no visible character may change, and
 * every inserted marker pair must parse back as one highlight at exactly the
 * offset where it was written. The parser is the authority here because marker
 * syntax is context sensitive.
 */
export function applyHighlightPlan(
  source: string,
  plan: HighlightPlan,
): string {
  if (plan.kind === "unchanged") return source;

  const { next, inserted } = buildPlanResult(source, plan);
  const before = analyzeSource(source).rendered;
  const parsed = parseMarkdown(next);
  if (renderedText(parsed.root) !== before) {
    throw new HighlightPlanError();
  }

  const spans = collectSpansFromRoot(parsed.root);
  for (const range of inserted) {
    if (
      !spans.some(
        (span) =>
          span.markerStart === range.start && span.markerEnd === range.end,
      )
    ) {
      throw new HighlightPlanError();
    }
  }

  return next;
}

export function applyHighlightRanges(
  source: string,
  ranges: SourceRange[],
): string {
  return applyHighlightPlan(source, planHighlight(source, ranges));
}
