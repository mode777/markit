export type TextSegment =
  | {
      kind: "text";
      value: string;
      start: number;
      end: number;
    }
  | {
      kind: "highlight";
      value: string;
      start: number;
      end: number;
      markerStart: number;
      markerEnd: number;
      contentStart: number;
      contentEnd: number;
    };

const HIGHLIGHT_PATTERN = /(?<!\\)==([^=\n]*?\S[^=\n]*?)==/g;

/**
 * Splits a text node into plain runs and Obsidian highlight marks. Offsets are
 * absolute UTF-16 indices in the Markdown source. Escaped `\==` and inline code
 * are not handled here because code is a separate mdast node.
 */
export function splitHighlights(
  value: string,
  baseOffset: number,
): TextSegment[] {
  const segments: TextSegment[] = [];
  let cursor = 0;

  for (const match of value.matchAll(HIGHLIGHT_PATTERN)) {
    const index = match.index ?? 0;
    const marker = match[0];
    const content = match[1];

    if (index > cursor) {
      segments.push({
        kind: "text",
        value: value.slice(cursor, index),
        start: baseOffset + cursor,
        end: baseOffset + index,
      });
    }

    const markerStart = baseOffset + index;
    const markerEnd = markerStart + marker.length;

    segments.push({
      kind: "highlight",
      value: content,
      start: markerStart,
      end: markerEnd,
      markerStart,
      markerEnd,
      contentStart: markerStart + 2,
      contentEnd: markerEnd - 2,
    });

    cursor = index + marker.length;
  }

  if (cursor < value.length) {
    segments.push({
      kind: "text",
      value: value.slice(cursor),
      start: baseOffset + cursor,
      end: baseOffset + value.length,
    });
  }

  return segments;
}
