# Module: Reader
Purpose: Load one Markdown document, render it with the reading design, and preserve the reader’s place. | Code: `src/features/reader/`

## Responsibilities
- Read `/read?path=…`, fetch through `StratofoldClient.read`, decode UTF-8, and parse with the Markdown engine.
- Choose the title from a leading H1 or the filename; never duplicate it.
- Toggle a minimal back chrome on tap; keep a progress hairline.
- Persist and restore a per-document scroll ratio; restore the parent folder’s offset on return.
- Resolve internal links; leave external links to the new-tab anchor from the engine.
- Map read failures to distinct, actionable states.

## Interface
- `<ReaderScreen />` — route component for `/read`; requires a connection and a non-empty path.
- `resolveDocumentLink(currentPath, href) → {kind: "read" | "browse", path} | null` — lexically resolves relative and root-relative links, ignores fragments, and treats query/fragment suffixes as routing metadata.
- `useReadingProgress(key, ready) → {progress, suspend}` — restores a saved ratio, reports 0–1 progress, and exposes an explicit suspend before navigation.
- `toReaderError(error) → ReaderError` — `settings`, `library`, or `retry` action.

## Relevant details
- Loading state is keyed by path; a path change never renders the previous document’s content.
- The reader writes no files and keeps no document cache in M1.
- Progress is a ratio, clamped to 0–1. Saves are delayed briefly to avoid write storms; explicit navigation calls `suspend()` first so a teardown scroll-to-zero cannot erase the position.
- The library stores folder scroll in sessionStorage and suspends its own scroll writes when a link is activated; `history.scrollRestoration` is manual.
- Chrome is `inert` and visually hidden when toggled off; a tap with a non-empty selection or on an interactive element does not toggle it.
- Internal links are resolved against the current document directory; `..` is applied lexically and the server sandbox remains the authority.
- The engine owns sanitisation, link policy, images, and highlight rendering; the reader only supplies data and navigation.

## Dependencies
- Uses: Stratofold client from connection context, Markdown engine, progress/library-scroll storage, React Router.
- Used by: app routes; M2 will add highlight actions to this screen.

## Decisions
| Date | Decision | Why | Alternatives | Status |
|---|---|---|---|---|
| 2026-12-13 | Title from a leading H1, otherwise filename | Avoids a duplicate title and keeps the first screen text-first | Always show a title bar, use file metadata | active |
| 2026-12-13 | Save a clamped scroll ratio | Robust across font and document-length changes | Save pixels, save heading anchors | active |
| 2026-12-13 | Suspend progress writes on navigation | Route teardown clamps scroll to zero and would otherwise overwrite the saved position | Save only in cleanup, trust browser restoration | active |
| 2026-12-13 | No document cache in M1 | Keeps the first reading loop small; M3 owns offline storage | Cache immediately | active |
