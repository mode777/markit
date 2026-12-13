# Change: 04-reader
Status: synced
Created: 2026-12-13
Parent: change-m1-reading-loop

## 1. Proposal

The library links to `/read`, but the screen is a placeholder. This stage makes
the reading loop real: load a Markdown file through Stratofold, render it with
the M0 typography and the new Markdown engine, keep chrome out of the way, show
progress, remember the reading position, and route internal links. Highlights
remain M2.

## 2. Goals & Non-Goals

- Goals:
  - Load `/read?path=…` through `client.read`, decode UTF-8, and render GFM.
  - Use the first H1 as the title, or the filename when there is no H1, without
    duplicating the title.
  - Hide/show the back chrome on a tap, keep a 2 px progress hairline, and return
    to the parent folder.
  - Remember a per-document scroll position in localStorage and restore it.
  - Resolve relative and root-relative Markdown links; route Markdown targets to
    the reader and other targets to the library.
  - Explain loading, unauthorized, forbidden, not-found, and network states.
- Non-Goals:
  - Highlight creation or removal (M2).
  - Offline cache (M3).
  - Text size, line height, or theme controls (stage 05 and M4).
  - Images, search, bookmarks, or table of contents.
  - Editing the document.

## 3. Added / Changed / Removed Requirements

### Added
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

### Changed
- `LIST-NAVIGATE` — Restore the folder scroll offset on return; previously: it named the offset without a storage mechanism.
  Rationale: The reader now makes the round trip real, so the library must restore it.

### Removed
None.

## 4. Architecture Changes

- **Reader module** — Add `src/features/reader/ReaderScreen.tsx`, `errors.ts`, `links.ts`, `useReadingProgress.ts`, and CSS.
- **Data** — `client.read(path)` returns the raw `Response`; decode text and parse with `parseMarkdown` in the async callback. No cache in M1.
- **Progress** — Add `src/lib/storage/progress.ts`, keyed by vdir id plus path, storing a 0–1 scroll ratio with a bounded map; disconnect clears it.
- **Library return** — Add a small session-scroll store used by `LibraryScreen` so a back navigation restores the previous folder offset.
- **Links** — The Markdown `onOpenLink` callback resolves paths and navigates; external links keep the engine’s new-tab behavior.
- **No writes** — The reader never uploads, never stores the source beyond the current render, and never caches API responses.

## 5. Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Scroll restoration fights browser scroll restoration | Set `history.scrollRestoration = "manual"` while the reader is mounted; restore in a double rAF after content renders |
| A path in a link escapes the vdir | Lexically resolve but never send a path the server sandbox can reject; a 404 becomes a reader error |
| Long documents block the main thread | Parse in the load callback; profile and move to a worker if needed |
| H1 detection duplicates a later heading | Only treat the first root child as the title; otherwise use the filename |
| Chrome toggle interferes with selection or links | Ignore taps with a non-empty selection and taps inside `a`, `button`, `mark`, or inputs |
| Progress writes on every scroll event | Throttle writes with `requestAnimationFrame`; save once more on unmount |
| A saved position points past a shortened document | Clamp the ratio to 0–1 and the resulting pixel offset to the current scroll range |

## 6. Acceptance Criteria & Validation

- [x] AC1 `READ-OPEN`: a document loads from a mocked Stratofold response — validate: component test and reader E2E.
- [x] AC2 `READ-GFM`: the rendered fixture includes heading, list, quote, code, and table — validate: reader E2E with a GFM note.
- [x] AC3 `READER-TITLE`: H1-first and filename-first titles are singletons — validate: component tests.
- [x] AC4 `READ-NO-HTML`: raw HTML does not execute — validate: engine test and reader fixture.
- [x] AC5 `READ-LINKS` + `READER-INTERNAL-LINK`: external and internal links behave differently — validate: link-resolver unit tests and a reader click test.
- [x] AC6 `READ-CHROME` + `READ-BACK`: chrome toggles and back returns to the parent folder — validate: component test and E2E.
- [x] AC7 `READ-PROGRESS` + `READ-POSITION`: progress reflects scroll and a position survives a round trip — validate: E2E reopen test.
- [x] AC8 `READER-ERROR`: failure classes render distinct actions — validate: component tests for 401/404/network.
- [x] AC9 `LIST-NAVIGATE`: the folder offset is restored — validate: component/E2E back test.
- [x] AC10: no page-level horizontal overflow at 320 or 390 px — validate: E2E viewport check and screenshot.

## 7. Questions & Decisions

- [x] Q1: Cache document text in M1? → No; the reader keeps it for the current view only. M3 adds IndexedDB.
- [x] Q2: Title from the first H1 anywhere or only the first block? → Only the first root block; otherwise filename. Avoids a duplicate below an intro paragraph.
- [x] Q3: Store scroll pixels or a ratio? → Ratio, clamped; font size changes and shorter documents stay safe.
- [x] Q4: Restore library scroll via browser history? → Use an explicit session store; browser restoration is inconsistent across browsers.
- [x] Q5: Handle fragment-only links? → Let the browser handle the in-page fragment; no reader navigation.
- [x] Q6: Show a top title bar? → No; chrome is a back affordance only, so the H1 remains the title.

## 8. Implementation Plan

- [x] T1 Add progress storage and link resolution helpers — files: `src/lib/storage/progress.ts`, `src/features/reader/links.ts`, tests — verify: `npm test`.
- [x] T2 Add reader loading, title, errors, and failure UI — files: `src/features/reader/ReaderScreen.tsx`, `src/features/reader/errors.ts` — verify: component tests.
- [x] T3 Add chrome, progress, position wiring, and reading CSS — files: `src/features/reader/ReaderScreen.css`, `src/features/reader/useReadingProgress.ts` — verify: E2E position test.
- [x] T4 Restore library scroll on return — files: `src/lib/storage/libraryScroll.ts`, `src/features/library/LibraryScreen.tsx` — verify: back-navigation test.
- [x] T5 Update E2E and run the full gate — files: `tests/e2e/fixtures.ts`, `tests/e2e/reader.spec.ts` — verify: `npm run test:e2e`, `npm run verify`.
