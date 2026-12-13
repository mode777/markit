# Feature: Markdown engine
Render GFM as safe React elements while preserving the source mapping that later highlights depend on.

## Requirements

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
