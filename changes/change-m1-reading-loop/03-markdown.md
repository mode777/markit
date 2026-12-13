# Change: 03-markdown
Status: synced
Created: 2026-12-13
Parent: change-m1-reading-loop

## 1. Proposal

The reader needs a Markdown pipeline that is both faithful and safe. This stage
builds the engine independently of the screen: parse GFM, preserve exact source
offsets on text runs, render React elements without raw HTML, classify links,
placeholder images, and render Obsidian `==…==` highlights. The reader and
highlight writer consume this engine in stages 04 and M2.

## 2. Goals & Non-Goals

- Goals:
  - Parse CommonMark + GFM with `unified`, `remark-parse`, and `remark-gfm`.
  - Keep UTF-16 source offsets on every rendered text run.
  - Render headings, paragraphs, emphasis, strong, delete, lists, task lists,
    block quotes, code, inline code, tables, rules, links, and breaks.
  - Never render raw HTML; drop unsafe link protocols.
  - Render `==highlight==` as a mark with marker offsets, skipping code.
  - Render images as a neutral placeholder with alt text and no request.
- Non-Goals:
  - Reading documents or routing (stage 04).
  - Creating or removing highlights (M2).
  - Images from the vdir (M5).
  - Syntax highlighting, footnotes UI, or frontmatter.
  - Sanitising with an external HTML library; there is no HTML path.

## 3. Added / Changed / Removed Requirements

### Added
- `MARKDOWN-GFM` — Render GitHub-flavoured Markdown.
  MarkIt shall render headings, paragraphs, emphasis, strong, delete, ordered and unordered lists, task lists, block quotes, fenced and inline code, tables, rules, links, and breaks from GFM.
  Rationale: The notes already use these constructs; a partial renderer breaks trust.
  Fit: A fixture containing every supported construct renders with the expected structure.
- `MARKDOWN-OFFSETS` — Preserve source offsets.
  MarkIt shall annotate every rendered text run with its UTF-16 start and end offsets in the original source.
  Rationale: M2’s safe highlight edit depends on exact source slices.
  Fit: A fixture’s text spans report offsets that slice back to the visible text.
- `MARKDOWN-NO-HTML` — Never execute document HTML.
  MarkIt shall not render raw HTML or inject document strings as HTML.
  Rationale: Notes can come from anywhere; the reader must not become an XSS path.
  Fit: A fixture with `<script>` and `<img onerror>` produces no script or image element.
- `MARKDOWN-LINKS` — Classify and route links safely.
  MarkIt shall render `http`/`https` links as new-tab links with `noopener noreferrer`, relative or root-relative links as in-vdir navigation, and other protocols as inert text.
  Rationale: Internal navigation stays in MarkIt; external sites must not gain a handle, and executable protocols must not activate.
  Fit: Fixture links expose the expected `href`/`target`/`rel` or no anchor.
- `MARKDOWN-HIGHLIGHT` — Render existing highlights.
  When the Markdown contains `==text==`, MarkIt shall render a mark with the marker and content offsets and shall not display the delimiters; code spans and code blocks are excluded.
  Rationale: Existing Obsidian highlights should read correctly before M2 can create them.
  Fit: A fixture renders a mark; `==` inside inline code stays literal.
- `MARKDOWN-IMAGE` — Placeholder images without a request.
  MarkIt shall render each image as an inert placeholder carrying its alt text and shall not request the image URL.
  Rationale: Native image loading cannot send the bearer token, and a broken icon is noise.
  Fit: A fixture image produces no `<img>` and no image network request.

### Changed
None.

### Removed
None.

## 4. Architecture Changes

- **Engine** — Add `src/lib/markdown/` with `parse.ts` (processor + types), `Markdown.tsx` (custom mdast renderer), `highlight.ts` (text splitting), and `markdown.css`.
- **Types** — Use a narrow internal mdast node shape rather than injecting HTML; GFM nodes are handled explicitly.
- **Renderer** — Build React elements from nodes; text runs become annotated spans; `Markdown` accepts an `onOpenLink` callback for relative navigation.
- **Security** — Raw HTML nodes return null; link protocols are allowlisted; images are placeholders.
- **No reader coupling** — The engine takes a source string and optional link callback; it does not fetch, store, or write.

## 5. Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Text offsets drift from the source | Derive each run from `position.start.offset` and `value.length`; test slice equality |
| An unknown GFM node crashes rendering | Switch on type, fall back to children, and render nothing for unsupported leaves |
| A link protocol becomes executable | Allow only http(s), relative, root-relative, and fragments; inert otherwise |
| Highlight regex captures escaped delimiters | Use a conservative single-line pattern and test unmatched/escaped forms |
| Raw HTML slips through | Do not use `dangerouslySetInnerHTML`; return null for `html` nodes; test fixtures |
| Tables break phone layout | Wrap tables in a horizontal scroll container in the engine CSS |

## 6. Acceptance Criteria & Validation

- [x] AC1 `MARKDOWN-GFM`: fixture renders headings, lists, quote, code, table, task list, and break — validate: component test queries each structure.
- [x] AC2 `MARKDOWN-OFFSETS`: text spans slice to visible text — validate: iterate annotated spans and compare `source.slice(start,end)`.
- [x] AC3 `MARKDOWN-NO-HTML`: raw HTML is inert — validate: fixture with `<script>`/`onerror`; assert no script/img and text preserved.
- [x] AC4 `MARKDOWN-LINKS`: link classes match the rules — validate: external target/rel; internal callback; `javascript:` inert.
- [x] AC5 `MARKDOWN-HIGHLIGHT`: marks and offsets are correct — validate: `==` fixture; inline-code exclusion.
- [x] AC6 `MARKDOWN-IMAGE`: placeholders only — validate: no `<img>` and alt text visible.
- [x] AC7: the engine has no fetch or storage side effects — validate: test mocks no network; review imports.
- [x] AC8: lint, typecheck, and tests pass — validate: `npm run lint`, `npm run typecheck`, `npm test`.

## 7. Questions & Decisions

- [x] Q1: `react-markdown` or a custom renderer? → Custom; only this gives every text run a source offset and no HTML path.
- [x] Q2: Sanitize HTML and render it? → No; raw HTML is unsupported in M1.
- [x] Q3: Footnote support? → Not in M1; definitions render nothing, references render their label.
- [x] Q4: Syntax highlighting? → No; fenced code stays monochrome until a later change.
- [x] Q5: Images? → Placeholder only; no URL request.
- [x] Q6: Highlight syntax library? → A small text splitter is enough for rendering; M2 will own exact source editing.

## 8. Implementation Plan

- [x] T1 Add the parser and typed node model — files: `src/lib/markdown/parse.ts`, `src/lib/markdown/types.ts` — verify: parser unit test.
- [x] T2 Add the highlight splitter and React renderer — files: `src/lib/markdown/highlight.ts`, `src/lib/markdown/Markdown.tsx` — verify: component tests.
- [x] T3 Add markdown layout CSS and verify the fixture corpus — files: `src/lib/markdown/markdown.css`, `src/lib/markdown/Markdown.test.tsx` — verify: `npm test`, `npm run lint`, `npm run build`.
