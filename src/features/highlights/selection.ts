import { parseMarkdown } from "../../lib/markdown/parse";
import type { MarkdownNode } from "../../lib/markdown/types";

export type SourceRange = {
  start: number;
  end: number;
};

export type SelectionReason =
  | "empty"
  | "outside"
  | "cross-block"
  | "code"
  | "overlap"
  | "unsupported"
  | "mismatch";

export type SelectionMapping =
  | { ok: true; range: SourceRange; text: string }
  | { ok: false; reason: SelectionReason; text: string };

const reasonMessages: Record<SelectionReason, string> = {
  empty: "Select a phrase to highlight.",
  outside: "Select text inside the note.",
  "cross-block": "Select within one paragraph.",
  code: "Code can't be highlighted.",
  overlap: "That text is already highlighted.",
  unsupported: "That selection can't be highlighted.",
  mismatch: "This selection can't be mapped safely.",
};

const BLOCK_SELECTOR = "p,h1,h2,h3,h4,h5,h6,li,td,th,pre,blockquote";
const ANNOTATED_SELECTOR = "[data-src-start][data-src-end]";

type AnnotatedRun = {
  node: Text;
  block: HTMLElement;
  sourceStart: number;
  sourceEnd: number;
  localStart: number;
  localEnd: number;
};

export function selectionReasonMessage(reason: SelectionReason): string {
  return reasonMessages[reason];
}

function normalize(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function plainText(node: MarkdownNode): string {
  if (
    node.type === "text" ||
    node.type === "inlineCode" ||
    node.type === "code"
  ) {
    return node.value ?? "";
  }
  if (node.type === "image" || node.type === "imageReference") {
    return node.alt ?? "";
  }
  if (node.type === "html" || node.type === "definition") {
    return "";
  }
  if (node.children) {
    return node.children.map(plainText).join(" ");
  }
  return "";
}

function visibleTextOfSlice(slice: string): string {
  return normalize(plainText(parseMarkdown(slice).root));
}

function trimRange(source: string, range: SourceRange): SourceRange {
  let { start, end } = range;

  while (start < end && /\s/.test(source[start] ?? "")) start += 1;
  while (end > start && /\s/.test(source[end - 1] ?? "")) end -= 1;

  return { start, end };
}

function annotatedHolder(node: Text): HTMLElement | null {
  return node.parentElement?.closest<HTMLElement>(ANNOTATED_SELECTOR) ?? null;
}

function blockOf(node: Text): HTMLElement | null {
  return node.parentElement?.closest<HTMLElement>(BLOCK_SELECTOR) ?? null;
}

function isInsideCode(node: Text): boolean {
  return Boolean(node.parentElement?.closest("code,pre"));
}

/**
 * Maps a DOM selection in the rendered article back to a verified, single-block
 * UTF-16 source range. It never mutates the document or touches the network.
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

  const fragment = range.cloneContents();
  if (fragment.querySelector("code,pre")) {
    return { ok: false, reason: "code", text: selected };
  }
  if (fragment.querySelector(".md-image,img,input")) {
    return { ok: false, reason: "unsupported", text: selected };
  }

  const walker = document.createTreeWalker(article, NodeFilter.SHOW_TEXT);
  const runs: AnnotatedRun[] = [];

  let current = walker.nextNode();
  while (current) {
    const node = current as Text;
    const startsInside = range.comparePoint(node, 0);
    const endsInside = range.comparePoint(node, node.length);

    if (!(endsInside < 0 || startsInside > 0)) {
      if (isInsideCode(node)) {
        return { ok: false, reason: "code", text: selected };
      }

      const holder = annotatedHolder(node);
      const highlight = holder?.closest("mark[data-hl-start][data-hl-end]");
      if (highlight) {
        return { ok: false, reason: "overlap", text: selected };
      }

      if (!holder) {
        if (node.data.trim() !== "") {
          return { ok: false, reason: "unsupported", text: selected };
        }
      } else {
        const block = blockOf(node);
        const sourceStart = Number(holder.getAttribute("data-src-start"));
        const sourceEnd = Number(holder.getAttribute("data-src-end"));

        if (!block || !Number.isFinite(sourceStart) || !Number.isFinite(sourceEnd)) {
          return { ok: false, reason: "unsupported", text: selected };
        }

        const localStart =
          node === range.startContainer ? range.startOffset : 0;
        const localEnd =
          node === range.endContainer ? range.endOffset : node.length;

        if (localEnd > localStart) {
          runs.push({
            node,
            block,
            sourceStart,
            sourceEnd,
            localStart,
            localEnd,
          });
        }
      }
    }

    current = walker.nextNode();
  }

  if (runs.length === 0) {
    return { ok: false, reason: "unsupported", text: selected };
  }

  if (runs[0].block !== runs[runs.length - 1].block) {
    return { ok: false, reason: "cross-block", text: selected };
  }

  const first = runs[0];
  const last = runs[runs.length - 1];
  const initial: SourceRange = {
    start: first.sourceStart + first.localStart,
    end: last.sourceEnd - (last.node.length - last.localEnd),
  };

  if (initial.end <= initial.start) {
    return { ok: false, reason: "empty", text: selected };
  }

  const trimmed = trimRange(source, initial);
  if (trimmed.end <= trimmed.start) {
    return { ok: false, reason: "empty", text: selected };
  }

  const slice = source.slice(trimmed.start, trimmed.end);
  const visible = normalize(selected);

  if (visibleTextOfSlice(slice) !== visible) {
    return { ok: false, reason: "mismatch", text: selected };
  }

  return { ok: true, range: trimmed, text: visible };
}
