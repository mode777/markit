import { decodeNamedCharacterReference } from "decode-named-character-reference";
import {
  planHighlight,
  type HighlightPlan,
  type HighlightSpan,
  type SourceRange,
} from "./plan";

export type SelectionReason =
  | "empty"
  | "outside"
  | "code"
  | "overlap"
  | "unsupported"
  | "mismatch";

export type SelectionMapping =
  | {
      ok: true;
      /** Source the ranges were verified against. */
      source: string;
      /** One verified range per block; never spans a block boundary. */
      ranges: SourceRange[];
      /** Merge and write plan for these ranges. */
      plan: HighlightPlan;
      text: string;
    }
  | { ok: false; reason: SelectionReason; text: string };

const reasonMessages: Record<SelectionReason, string> = {
  empty: "Select a phrase to highlight.",
  outside: "Select text inside the note.",
  code: "Code can't be highlighted.",
  // The mapping stays valid here; the action bar uses this copy when the plan
  // has nothing to write because the selection is already fully marked.
  overlap: "That text is already highlighted.",
  unsupported: "That selection can't be highlighted.",
  mismatch: "This selection can't be mapped safely.",
};

const BLOCK_SELECTOR = "p,h1,h2,h3,h4,h5,h6,li,td,th,pre,blockquote";
const ANNOTATED_SELECTOR = "[data-src-start][data-src-end]";

type AnnotatedRun = {
  node: Text;
  block: HTMLElement;
  localStart: number;
  localEnd: number;
  sourceStart: number;
  sourceEnd: number;
};

type OffsetMap = {
  rawStart: number;
  /** `boundaries[i]` is the raw offset for decoded index `i`. */
  boundaries: number[];
};

const offsetMaps = new WeakMap<
  HTMLElement,
  { source: string; map: OffsetMap | null }
>();

export function selectionReasonMessage(reason: SelectionReason): string {
  return reasonMessages[reason];
}

function normalize(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function trimRange(source: string, range: SourceRange): SourceRange {
  let { start, end } = range;

  while (start < end && /\s/.test(source[start] ?? "")) start += 1;
  while (end > start && /\s/.test(source[end - 1] ?? "")) end -= 1;

  return { start, end };
}

function decodeEntity(entity: string): string | null {
  if (!entity.startsWith("&") || !entity.endsWith(";")) return null;
  const body = entity.slice(1, -1);

  if (body.startsWith("#")) {
    const hex = body[1] === "x" || body[1] === "X";
    const digits = hex ? body.slice(2) : body.slice(1);
    if (digits === "" || !/^[0-9a-fA-F]+$/.test(digits)) return null;

    const code = Number.parseInt(digits, hex ? 16 : 10);
    if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return null;

    try {
      return String.fromCodePoint(code);
    } catch {
      return null;
    }
  }

  const decoded = decodeNamedCharacterReference(body);
  return decoded === false ? null : decoded;
}

/**
 * Aligns a raw source slice with the text a DOM node shows. Escapes and
 * character references make the two differ in length, so a plain
 * `start + offset` would drift. Returns null when the text cannot be
 * reconstructed, which the caller treats as an unsafe mapping.
 */
function alignText(raw: string, decoded: string): number[] | null {
  if (raw === decoded) {
    return Array.from({ length: decoded.length + 1 }, (_, index) => index);
  }

  const boundaries = new Array<number>(decoded.length + 1).fill(-1);
  boundaries[0] = 0;

  let rawIndex = 0;
  let textIndex = 0;

  while (rawIndex < raw.length && textIndex < decoded.length) {
    if (raw[rawIndex] === "\\" && rawIndex + 1 < raw.length) {
      const escaped = raw[rawIndex + 1];
      if (escaped === decoded[textIndex]) {
        boundaries[textIndex] = rawIndex;
        boundaries[textIndex + 1] = rawIndex + 2;
        rawIndex += 2;
        textIndex += 1;
        continue;
      }
    }

    if (raw[rawIndex] === "&") {
      const semicolon = raw.indexOf(";", rawIndex + 1);
      if (semicolon !== -1 && semicolon - rawIndex <= 32) {
        const value = decodeEntity(raw.slice(rawIndex, semicolon + 1));
        if (value !== null && decoded.startsWith(value, textIndex)) {
          boundaries[textIndex] = rawIndex;
          for (let index = 1; index < value.length; index += 1) {
            boundaries[textIndex + index] = -1;
          }
          boundaries[textIndex + value.length] = semicolon + 1;
          rawIndex = semicolon + 1;
          textIndex += value.length;
          continue;
        }
      }
    }

    if (raw[rawIndex] === decoded[textIndex]) {
      boundaries[textIndex] = rawIndex;
      boundaries[textIndex + 1] = rawIndex + 1;
      rawIndex += 1;
      textIndex += 1;
      continue;
    }

    return null;
  }

  if (rawIndex !== raw.length || textIndex !== decoded.length) return null;
  return boundaries;
}

function offsetMapFor(
  holder: HTMLElement,
  node: Text,
  source: string,
): OffsetMap | null {
  const cached = offsetMaps.get(holder);
  if (cached && cached.source === source) return cached.map;

  const isHighlight = holder.tagName === "MARK";
  const rawStart = Number(
    holder.getAttribute(
      isHighlight ? "data-hl-content-start" : "data-src-start",
    ),
  );
  const rawEnd = Number(
    holder.getAttribute(
      isHighlight ? "data-hl-content-end" : "data-src-end",
    ),
  );

  let map: OffsetMap | null = null;
  if (
    Number.isInteger(rawStart) &&
    Number.isInteger(rawEnd) &&
    rawStart >= 0 &&
    rawEnd <= source.length &&
    rawEnd >= rawStart &&
    (holder.textContent ?? "") === node.data
  ) {
    const boundaries = alignText(source.slice(rawStart, rawEnd), node.data);
    if (boundaries) map = { rawStart, boundaries };
  }

  offsetMaps.set(holder, { source, map });
  return map;
}

function holderOf(node: Text): HTMLElement | null {
  return node.parentElement?.closest<HTMLElement>(ANNOTATED_SELECTOR) ?? null;
}

function blockOf(node: Text): HTMLElement | null {
  return node.parentElement?.closest<HTMLElement>(BLOCK_SELECTOR) ?? null;
}

function isInsideCode(node: Text): boolean {
  return Boolean(node.parentElement?.closest("code,pre"));
}

function isInsideImage(node: Text): boolean {
  return Boolean(node.parentElement?.closest(".md-image,img"));
}

function rangeIntersectsNode(range: Range, node: Node): boolean {
  if (typeof range.intersectsNode === "function") {
    try {
      return range.intersectsNode(node);
    } catch {
      // Fall through to the boundary comparison below.
    }
  }

  const nodeRange = document.createRange();
  nodeRange.selectNodeContents(node);
  return (
    range.compareBoundaryPoints(Range.START_TO_END, nodeRange) < 0 &&
    range.compareBoundaryPoints(Range.END_TO_START, nodeRange) > 0
  );
}

function sourceOffset(map: OffsetMap, local: number): number | null {
  const boundary = map.boundaries[local];
  if (boundary === undefined || boundary < 0) return null;
  return map.rawStart + boundary;
}

/**
 * Reads existing highlight spans from the rendered marks. This keeps selection
 * mapping off the parser: a long document only pays for one parse when the
 * reader actually commits a highlight.
 */
function highlightSpansFromDom(
  article: HTMLElement,
  source: string,
): HighlightSpan[] | null {
  const marks = article.querySelectorAll<HTMLElement>(
    "mark[data-hl-start][data-hl-end]",
  );
  const spans: HighlightSpan[] = [];

  for (const mark of marks) {
    const markerStart = Number(mark.getAttribute("data-hl-start"));
    const markerEnd = Number(mark.getAttribute("data-hl-end"));
    const contentStart = Number(mark.getAttribute("data-hl-content-start"));
    const contentEnd = Number(mark.getAttribute("data-hl-content-end"));

    if (
      !Number.isInteger(markerStart) ||
      !Number.isInteger(markerEnd) ||
      markerStart < 0 ||
      markerEnd > source.length ||
      markerEnd - markerStart < 4 ||
      source.slice(markerStart, markerStart + 2) !== "==" ||
      source.slice(markerEnd - 2, markerEnd) !== "==" ||
      contentStart !== markerStart + 2 ||
      contentEnd !== markerEnd - 2
    ) {
      return null;
    }

    spans.push({ markerStart, markerEnd, contentStart, contentEnd });
  }

  return spans;
}

/**
 * Maps a DOM selection in the rendered article to verified UTF-16 source
 * ranges. A selection that covers several blocks is split into one range per
 * block; it never mutates the document or touches the network.
 */
export function mapSelection(
  article: HTMLElement,
  source: string,
  selection: Selection | null = window.getSelection(),
): SelectionMapping {
  if (!selection || selection.rangeCount === 0) {
    return { ok: false, reason: "empty", text: "" };
  }

  const range = selection.getRangeAt(0);
  const selected = range.toString();

  if (
    !article.contains(range.startContainer) ||
    !article.contains(range.endContainer)
  ) {
    return { ok: false, reason: "outside", text: selected };
  }

  if (range.collapsed || selected.trim() === "") {
    return { ok: false, reason: "empty", text: selected };
  }

  const walker = document.createTreeWalker(article, NodeFilter.SHOW_TEXT);
  const runs: AnnotatedRun[] = [];

  let current = walker.nextNode();
  while (current) {
    const node = current as Text;

    if (node.length > 0 && rangeIntersectsNode(range, node)) {
      const localStart =
        node === range.startContainer
          ? Math.min(range.startOffset, node.length)
          : 0;
      const localEnd =
        node === range.endContainer
          ? Math.min(range.endOffset, node.length)
          : node.length;

      if (localEnd > localStart) {
        if (isInsideCode(node)) {
          return { ok: false, reason: "code", text: selected };
        }
        if (isInsideImage(node)) {
          return { ok: false, reason: "unsupported", text: selected };
        }

        const holder = holderOf(node);
        if (!holder) {
          if (node.data.slice(localStart, localEnd).trim() !== "") {
            return { ok: false, reason: "unsupported", text: selected };
          }
        } else {
          const block = blockOf(node);
          if (!block) {
            return { ok: false, reason: "unsupported", text: selected };
          }

          const map = offsetMapFor(holder, node, source);
          if (!map) {
            return { ok: false, reason: "mismatch", text: selected };
          }

          const start = sourceOffset(map, localStart);
          const end = sourceOffset(map, localEnd);
          if (start === null || end === null || end <= start) {
            return { ok: false, reason: "mismatch", text: selected };
          }

          runs.push({
            node,
            block,
            localStart,
            localEnd,
            sourceStart: start,
            sourceEnd: end,
          });
        }
      }
    }

    current = walker.nextNode();
  }

  if (runs.length === 0) {
    return { ok: false, reason: "unsupported", text: selected };
  }

  const groups: { block: HTMLElement; runs: AnnotatedRun[] }[] = [];
  for (const run of runs) {
    const previous = groups[groups.length - 1];
    if (previous && previous.block === run.block) {
      previous.runs.push(run);
    } else {
      groups.push({ block: run.block, runs: [run] });
    }
  }

  const ranges: SourceRange[] = [];
  for (const group of groups) {
    const first = group.runs[0];
    const last = group.runs[group.runs.length - 1];
    const rangeInBlock = trimRange(source, {
      start: first.sourceStart,
      end: last.sourceEnd,
    });
    if (rangeInBlock.end > rangeInBlock.start) ranges.push(rangeInBlock);
  }

  if (ranges.length === 0) {
    return { ok: false, reason: "empty", text: selected };
  }

  let plan: HighlightPlan;
  try {
    const existing = highlightSpansFromDom(article, source);
    plan = planHighlight(source, ranges, existing ?? undefined);
  } catch {
    return { ok: false, reason: "mismatch", text: selected };
  }

  return { ok: true, source, ranges, plan, text: normalize(selected) };
}
