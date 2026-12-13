# Feature: Reader
Display a Markdown document as a calm, phone-first reading view.

## Requirements

- `READ-OPEN` — Open a document.
  When the reader selects a Markdown file, MarkIt shall load it through Stratofold, decode it as UTF-8, and show a quiet loading state until the first render or an error.
  Rationale: Opening a note should feel immediate and never flash a blank page.
  Fit: A valid file renders; a missing file shows the not-found state; a slow request shows a loading state without layout jump.

- `READ-GFM` — Render common Markdown faithfully.
  MarkIt shall render headings, paragraphs, emphasis, lists, block quotes, fenced code, inline code, tables, rules, and links from GitHub-flavoured Markdown.
  Rationale: The notes already use these constructs; a partial renderer breaks trust.
  Fit: A fixture containing every listed construct renders with the expected structure and no raw Markdown punctuation visible.

- `READ-NO-HTML` — Never execute document HTML.
  MarkIt shall not render raw HTML from the Markdown.
  Rationale: Notes can come from anywhere; the reader must not become an XSS path.
  Fit: A fixture with `<script>` and `<img onerror>` renders no script and no image element.

- `READ-LINKS` — Route links predictably.
  When the reader activates an in-vdir Markdown link, MarkIt shall open that document; when they activate an external HTTP(S) link, MarkIt shall open it in a new tab with `noopener noreferrer`.
  Rationale: Internal navigation should stay in the reading experience; external sites should not gain a handle on the app.
  Fit: Both classes navigate as specified.

- `READ-UNSAFE-LINK` — Drop unsafe protocols.
  If a Markdown link uses a protocol other than `http`, `https`, or a relative in-vdir path, then MarkIt shall render it as inert text.
  Rationale: `javascript:` and `data:` links are executable content disguised as navigation.
  Fit: A `javascript:` link has no active target and cannot be activated by tap or keyboard.

- `READ-IMAGE` — Do not make unauthenticated image requests.
  While inline images are unsupported, MarkIt shall render a neutral placeholder in place of each image instead of requesting the image URL.
  Rationale: Native image loading cannot send the bearer token, and a broken icon is noise.
  Fit: An image in a note produces a placeholder and no image network request.

- `READ-CHROME` — Keep chrome transient.
  When the reader taps the middle of the page, MarkIt shall toggle the reader’s top bar.
  Rationale: The page is the product; controls should disappear while reading.
  Fit: The article is readable with chrome hidden, and a second tap restores the bar.

- `READ-BACK` — Return to the library.
  When the reader activates the back control, MarkIt shall return to the folder that contained the document.
  Rationale: Leaving a note should not cost the reader their place in the library.
  Fit: Back lands on the source folder with its previous scroll offset.

- `READ-PROGRESS` — Show reading progress.
  MarkIt shall display a 2 px progress hairline above the bottom safe area whose length reflects the document’s scroll position.
  Rationale: A long note needs a quiet sense of place without a page counter.
  Fit: The hairline grows monotonically from empty at the top to full at the end.

- `READ-POSITION` — Remember the reading position.
  MarkIt shall save a per-document position and restore it when the same document is opened again on the device.
  Rationale: A phone reading session is often interrupted.
  Fit: Leaving at the middle of a long note and reopening restores the same block and approximate scroll offset.

- `READ-TYPE` — Offer readable type controls.
  MarkIt shall let the reader choose Paper, Night, or System theme; text size; line height; and serif or sans typeface, applying changes live and persisting them on the device.
  Rationale: Reading comfort is personal and central to the product.
  Fit: Each control changes the article immediately and survives a reload.

- `READ-OFFLINE-CACHED` — Read a cached document offline.
  While the device is offline and a cached copy exists, MarkIt shall render it with a visible cached label.
  Rationale: The app shell is installable; offline reading is the useful half of that promise.
  Fit: A previously opened note is readable offline and carries the cached label.

- `READ-OFFLINE-MISS` — Explain an uncached document offline.
  If the device is offline and no cached copy exists, then MarkIt shall explain that the note must be downloaded while online.
  Rationale: An unhandled fetch failure looks like a broken app.
  Fit: An unopened note shows the explanation and no blank screen.

- `READER-TITLE` — Choose a single document title.
  When the document starts with a level-one heading, MarkIt shall use that heading as the title and shall not render another title above it; otherwise it shall use the filename without its Markdown extension.
  Rationale: A duplicated title wastes the first screen and looks unfinished.
  Fit: An H1-first fixture renders one matching heading; a filename-first fixture renders the filename-derived title once.

- `READER-INTERNAL-LINK` — Resolve links within the vdir.
  When the reader activates a relative or root-relative Markdown link, MarkIt shall resolve it against the current document, route Markdown targets to `/read`, and route other targets to the library.
  Rationale: Notes link to each other; internal navigation should feel native.
  Fit: `../essays/next.md` opens the reader; a folder link opens that folder; a fragment stays in the document.

- `READER-ERROR` — Explain document failures.
  If a document cannot be opened, MarkIt shall distinguish an unauthorized token, a forbidden path, a missing file, a network failure, and a server failure, with the applicable next action.
  Rationale: A reader that shows a blank page cannot be trusted with notes.
  Fit: Each failure class renders its own message; unauthorized offers Settings, missing offers the library, and network offers Retry.

- `READ-RESPONSIVE` — Fit every phone.
  MarkIt shall avoid horizontal page overflow at 320–430 px, keep code blocks and tables horizontally scrollable within their block, respect safe-area insets, and remain usable at 200% text scaling.
  Rationale: Reading must not require sideways scrolling or clipped text.
  Fit: Fixtures with long code, wide tables, long URLs, and enlarged text show no page-level horizontal scrollbar and no clipped controls.
