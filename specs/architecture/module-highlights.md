# Module: Highlights
Purpose: Turn a text selection into a safe, conditional edit of the Markdown file, and remove existing highlights the same way. | Code: planned `src/features/highlights/`

## Responsibilities
- Offer highlighting only when the token role is `editor` and the selection is a single, eligible block.
- Map the selection to exact source offsets, trim whitespace, and verify the source slice equals the visible selection.
- Insert `==` around the range, upload with `ifVersion`, and refresh the local copy and version.
- Remove a highlight by deleting its two marker pairs with the same protocol.
- Serialize writes per file and surface conflicts without overwriting.

## Interface
- `canHighlight(state) → boolean` — role is editor, selection is non-empty, single-block, not code, and not intersecting an existing highlight.
- `createHighlight(selection) → Promise<HighlightResult>` — `{ text, version, range }` on success; errors: `readonly`, `conflict`, `unauthorized`, `retryable`, `server`, `mismatch`.
- `removeHighlight(highlight) → Promise<HighlightResult>` — same protocol, deleting marker pairs only.
- `saving` state — one in-flight mutation per file; a second action is disabled.
- `clear()` — drop pending UI state when leaving the reader.

## Relevant details
Write sequence, serialized by a per-path mutex:

1. `stat(path)` → `{ version }`.
2. `read(path)` → exact source text.
3. Re-find the target range and verify it still matches the selection/highlight.
4. Splice the source string; for insertion, apply the end marker first so earlier offsets stay valid.
5. `upload(path, new Blob([next]), { ifVersion: version })`.
6. `stat(path)` again to refresh the cached version. If this fails, mark the cache stale; do not guess a version.

- Only the four marker characters change. Line endings, trailing spaces, BOMs, and all unrelated bytes are preserved.
- On `kind === "conflict"`, stop, re-read the file, and show “This note changed on the server. Reload to see the latest.” No automatic merge and no force write.
- On network failure, keep the document and selection, offer Retry, and never queue an offline write in v1.
- A highlight that crosses a block boundary is refused with “Select within one paragraph.” Multi-paragraph support is future work.
- The exact-slice verification is mandatory: a mismatch is a refusal, not a guess. A missed highlight is acceptable; a corrupted note is not.
- Removal uses the marker offsets found in the current parse, not offsets cached from an earlier session.
- Optimistic UI may show the marker immediately, but a failed write must roll it back and explain.

## Dependencies
- Uses: Markdown engine (ranges, highlights), Stratofold gateway (mutex, errors), reader state (current text and version).
- Used by: reader selection action, highlight tap action, settings role gating.

## Decisions
| Date | Decision | Why | Alternatives | Status |
|---|---|---|---|---|
| 2026-12-13 | Surgical source splice with exact-slice verification | Preserves formatting and prevents corruption from mapping bugs | Parse → reserialize Markdown | active |
| 2026-12-13 | Stop on conflict; no auto-merge | Concurrent edits are rare and a wrong merge is invisible data loss | Reapply markers to the latest text automatically | active |
| 2026-12-13 | One block per highlight | A single `==` pair across Markdown blocks produces invalid structure in some tools | Split automatically into multiple highlights | active |
