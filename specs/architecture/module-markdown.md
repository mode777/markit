# Module: Markdown
Purpose: Parse a Markdown document while preserving exact source offsets, and render it as safe React elements. | Code: planned `src/lib/markdown/`

## Responsibilities
- Parse with `unified` + `remark-parse` + `remark-gfm`, retaining `position.start.offset` / `position.end.offset` on every node.
- Render block and inline nodes as React elements; never inject HTML.
- Wrap each text run in an element carrying `data-src-start` and `data-src-end`.
- Recognise Obsidian-style `==…==` in text nodes, skip code and inline code, and emit `<mark>` elements with marker/content offsets.
- Provide stable source offsets to the highlight module for selection mapping and removal.

## Interface
- `parseDocument(source: string) → MarkdownDocument` — source, mdast, and a lookup from rendered text runs to source ranges. Throws only on unrecoverable parser failure.
- `<Markdown document={…} onOpenLink={…} />` — renders GFM content; links are resolved by the caller.
- `mapSelectionToRange(document, anchor, focus) → SourceRange | SelectionError` — returns trimmed start/end offsets, or a reason (`outside`, `cross-block`, `code`, `overlap`, `mismatch`). The final slice check lives in Highlights.
- `findHighlights(document) → HighlightRange[]` — marker start/end plus content start/end for each rendered highlight.

## Relevant details
- Offsets are UTF-16 indices into the exact source string; they match `String.prototype.slice` and remark's position offsets.
- Inline formatting keeps semantic elements (`strong`, `em`, `a`, `code`); annotated spans are the leaves, so a selection can be mapped even inside emphasis.
- Raw HTML is not rendered. The renderer only creates known React elements, which removes the need for an HTML sanitizer.
- Links are accepted only for `http:`, `https:`, and in-vdir relative targets. `javascript:`, `data:`, and unknown protocols are dropped. External links open in a new tab with `rel="noopener noreferrer"`.
- The `==` transform is a remark walk, not a global string replace. It skips `inlineCode` and `code`, rejects an empty body, and does not nest highlights.
- Images render a neutral placeholder in v1; no request is made that cannot carry the token.
- A large document is parsed synchronously first. If profiling shows a main-thread block over 100 ms, parsing moves to a worker without changing this interface.
- The renderer is a pure function of source; it never mutates the document or writes through the client.

## Dependencies
- Uses: `unified`, `remark-parse`, `remark-gfm`, React.
- Used by: reader, highlights.

## Decisions
| Date | Decision | Why | Alternatives | Status |
|---|---|---|---|---|
| 2026-12-13 | Custom mdast → React renderer | Text-node source positions are needed for safe edits; raw HTML injection is unacceptable | `react-markdown` without offsets, HTML + sanitizer | active |
| 2026-12-13 | `==…==` as a remark transform | Positions survive and code spans are easy to exclude | Regex over the source string, HTML `<mark>` | active |
