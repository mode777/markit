# Module: Markdown
Purpose: Parse a Markdown document while preserving exact source offsets, and render it as safe React elements. | Code: `src/lib/markdown/`

## Responsibilities
- Parse with `unified` + `remark-parse` + `remark-gfm`, retaining `position.start.offset` / `position.end.offset` on every node.
- Render block and inline nodes as React elements; never inject HTML.
- Wrap each text run in an element carrying `data-src-start` and `data-src-end`.
- Recognise Obsidian-style `==…==` in text nodes, skip code and inline code, and emit `<mark>` elements with marker/content offsets.
- Provide the text-run and highlight offsets that the reader and M2 highlight module consume.

## Interface
- `parseMarkdown(source: string) → MarkdownDocument` — source plus the internal mdast-shaped tree. Implemented in `parse.ts`.
- `<Markdown document={…} onOpenLink={…} />` — renders GFM content; relative links call the optional callback. Implemented in `Markdown.tsx`.
- `splitHighlights(value, baseOffset) → TextSegment[]` — splits one text node into plain runs and marks with absolute marker/content offsets. Implemented in `highlight.ts`.
- `mapSelectionToRange` / `findHighlights` — planned for M2; selection mapping needs the rendered DOM and is not part of this stage.

## Relevant details
- Offsets are UTF-16 indices into the exact source string; they match `String.prototype.slice` and remark's position offsets.
- Inline formatting keeps semantic elements (`strong`, `em`, `a`, `code`); annotated spans are the leaves, so a selection can be mapped even inside emphasis.
- Raw HTML is not rendered. The renderer only creates known React elements, which removes the need for an HTML sanitizer.
- Links are accepted only for `http:`, `https:`, protocol-relative external URLs, fragments, and relative/root-relative targets. `javascript:`, `data:`, `mailto:`, and unknown protocols become inert text. External links open in a new tab with `rel="noopener noreferrer"`.
- `==` handling is a per-text-node splitter. It excludes `inlineCode` and `code` by node type, ignores escaped openers, requires non-whitespace content, and does not nest highlights.
- Images render a neutral placeholder in v1; no request is made that cannot carry the token.
- A large document is parsed synchronously first. If profiling shows a main-thread block over 100 ms, parsing moves to a worker without changing this interface.
- The renderer is a pure function of source; it never mutates the document or writes through the client.

## Dependencies
- Uses: `unified`, `remark-parse`, `remark-gfm`, React.
- Used by: reader (stage 04), highlights (M2), tests.

## Decisions
| Date | Decision | Why | Alternatives | Status |
|---|---|---|---|---|
| 2026-12-13 | Custom mdast → React renderer | Text-node source positions are needed for safe edits; raw HTML injection is unacceptable | `react-markdown` without offsets, HTML + sanitizer | active |
| 2026-12-13 | Split `==…==` per text node | Code spans are separate nodes and offsets stay exact without rewriting the tree | Remark transform, HTML `<mark>` | active |
| 2026-12-13 | Raw HTML is unsupported, not sanitized | No HTML path means no sanitizer bypass surface | DOMPurify + HTML rendering | active |
