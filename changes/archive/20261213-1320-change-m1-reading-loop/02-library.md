# Change: 02-library
Status: synced
Created: 2026-12-13
Parent: change-m1-reading-loop

## 1. Proposal

The app can connect, but the library screen is a placeholder. This stage turns it
into a browsable view of the connected vdir: folders and Markdown only, folders
first, a breadcrumb trail, pull-to-refresh plus a focusable refresh control, and
plain empty/error states. It does not read a document yet; documents link to the
reader route built in stage 04.

## 2. Goals & Non-Goals

- Goals:
  - List the vdir root and nested folders through `client.list(path)`.
  - Show directories and `.md`/`.markdown` files only; folders first, then
    case-insensitive alphabetical.
  - Provide breadcrumbs, parent back navigation, and a per-row file/folder link.
  - Support pull-to-refresh and a focusable refresh control; keep old entries
    visible while a refresh is in flight.
  - Explain loading, empty, unauthorized, forbidden, not-found, and network states.
- Non-Goals:
  - Offline cached listings (M3).
  - Document rendering (stages 03–04).
  - Search, sorting controls, or file actions.
  - Reading-time estimates or title inference from file contents.

## 3. Added / Changed / Removed Requirements

### Added
- `LIST-LOADING` — Show a quiet listing state.
  While a folder is loading, MarkIt shall show a quiet loading indication; when refreshing a loaded folder, it shall keep the current entries visible until the new result arrives.
  Rationale: A blank flash or disappearing list makes a slow connection feel broken.
  Fit: First load shows a loading line; a refresh leaves rows visible and marks refresh activity.
- `LIST-REFRESH-CONTROL` — Provide an accessible refresh action.
  MarkIt shall expose a focusable refresh control in addition to the pull gesture.
  Rationale: A gesture-only action excludes keyboard and assistive-technology users.
  Fit: A button with an accessible name refreshes the current folder.

### Changed
None.

### Removed
None.

## 4. Architecture Changes

- **Library module** — Add `src/features/library/LibraryScreen.tsx`, a typed error mapper, path helpers, and feature CSS.
- **Routing** — `/browse?path=…` reads the path from `useSearchParams`; folder and file rows navigate with encoded query paths.
- **Data** — Use the shared `StratofoldClient.list(path)`; no cache and no writes.
- **Presentation** — Rows use a single-column hairline list; breadcrumbs are a horizontally scrollable UI nav; pull-to-refresh uses touch events at scroll top.
- **Accessibility** — The list is a `nav`/list with links; refresh has a button; loading and errors use `aria-live`/`role="alert"`.

## 5. Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Paths with reserved characters break navigation | Encode the whole virtual path in the `path` query value and test `#`, `?`, spaces |
| Refresh races a path change | Ignore stale promises with a request token; abort state updates after unmount |
| Pull gesture triggers while scrolling | Only begin at `window.scrollY <= 0` and require a downward pull past a threshold |
| Sorting differs by locale | Use `localeCompare` with `sensitivity: "base"`, then a stable name tiebreak |
| Too many rows make the page heavy | Render the list plainly; virtualization is deferred until real data shows a need |
| Error copy leaks server details | Map the client failure kind to short app copy; never show the token |

## 6. Acceptance Criteria & Validation

- [x] AC1 `LIST-ROOT`: root lists on entry — validate: fixture test starts at root and renders its entries.
- [x] AC2 `LIST-MARKDOWN`: non-Markdown files are hidden — validate: fixture with `.md`, `.MD`, `.markdown`, `.png`, `.txt`.
- [x] AC3 `LIST-ORDER`: folders first, then case-insensitive names — validate: fixture order test.
- [x] AC4 `LIST-NAVIGATE`: breadcrumbs and parent/child links encode the path — validate: fixture with spaces and `#`; assert hrefs.
- [x] AC5 `LIST-REFRESH` + `LIST-REFRESH-CONTROL`: refresh preserves entries and updates them — validate: component test clicks Refresh and asserts the changed rows.
- [x] AC6 `LIST-EMPTY`: an empty folder says “No Markdown here.” — validate: empty fixture.
- [x] AC7 `LIST-ERROR`: failure classes render distinct copy and Retry — validate: unauthorized, not-found, and network fixtures.
- [x] AC8 `LIST-LOADING`: loading and refreshing are distinguishable — validate: deferred promise test.
- [x] AC9: the app still builds, tests, and lints — validate: `npm test`, `npm run lint`, `npm run build`.

## 7. Questions & Decisions

- [x] Q1: Sort control? → No; folders-first alphabetical is fixed for v1.
- [x] Q2: Show non-Markdown files disabled? → No; hide them.
- [x] Q3: Reading-time estimates? → No; that requires fetching file contents.
- [x] Q4: Virtualize the list? → Not yet; add only if a real vdir demonstrates a problem.
- [x] Q5: Pull-to-refresh plus button? → Yes; gesture for speed, button for accessibility.
- [x] Q6: Cache the last listing? → M3 owns offline listings; do not add a cache now.

## 8. Implementation Plan

- [x] T1 Add path/error helpers and the library data flow — files: `src/features/library/paths.ts`, `src/features/library/errors.ts`, `src/features/library/LibraryScreen.tsx` — verify: unit/component tests.
- [x] T2 Add list, breadcrumb, refresh, pull, and state styling — files: `src/features/library/LibraryScreen.css` — verify: component tests and phone screenshot.
- [x] T3 Verify filtering, order, empty/error, and refresh — files: `src/features/library/LibraryScreen.test.tsx`, `src/features/library/paths.test.ts` — verify: `npm test`, `npm run lint`, `npm run build`.
