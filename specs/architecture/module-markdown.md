# Module: Markdown
Purpose: Parse a Markdown document while preserving exact source offsets, and render it as safe React elements. | Code: `src/lib/markdown/`

## Responsibilities
- Parse with `unified` + `remark-parse` + `remark-gfm`, retaining `position.start.offset` / `position.end.offset` on every node.
- Render block and inline nodes as React elements; never inject HTML.
- Wrap each text run in an element carrying `data-src-start` and `data-src-end`.
- Recognise Obsidian-style `==…==` with `remark-highlight-mark` (micromark), including inline emphasis/strong/links inside the highlight, and emit `<mark>` elements with marker/content offsets.
- Provide the text-run and highlight offsets that the reader and M2 highlight module consume.

## Interface
- `parseMarkdown(source: string) → MarkdownDocument` — source plus the internal mdast-shaped tree. Implemented in `parse.ts`.
- `<Markdown document={…} onOpenLink={…} />` — renders GFM content; relative links call the optional callback. Implemented in `Markdown.tsx`.
- `splitHighlights(value, baseOffset) → TextSegment[]` — retained as a conservative fallback for text nodes not consumed by the micromark highlight construct; valid highlights arrive as `highlight` mdast nodes.
- `mapSelectionToRange` / `findHighlights` — planned for M2; selection mapping needs the rendered DOM and is not part of this stage.

## Relevant details
- Offsets are UTF-16 indices into the exact source string; they match `String.prototype.slice` and remark's position offsets.
- Inline formatting keeps semantic elements (`strong`, `em`, `a`, `code`); annotated spans are the leaves, so a selection can be mapped even inside emphasis.
- Raw HTML is not rendered. The renderer only creates known React elements, which removes the need for an HTML sanitizer.
- Links are accepted only for `http:`, `https:`, protocol-relative external URLs, fragments, and relative/root-relative targets. `javascript:`, `data:`, `mailto:`, and unknown protocols become inert text. External links open in a new tab with `rel="noopener noreferrer"`.
- `==` handling is parsed by the micromark highlight extension. A `highlight` node can contain inline emphasis, strong, links, and text, so a highlight crossing bold formatting remains one mark. Code constructs are excluded by the parser. The older text splitter remains a fallback for unparsed text.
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
| 2026-12-13 | Parse `==…==` with micromark | Highlights can contain inline formatting and still expose positions | Per-text-node splitter, remark transform | active |
| 2026-12-13 | Raw HTML is unsupported, not sanitized | No HTML path means no sanitizer bypass surface | DOMPurify + HTML rendering | active |
