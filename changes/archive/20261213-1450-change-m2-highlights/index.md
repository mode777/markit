# Multi-stage change: M2 highlights
Status: synced
Created: 2026-12-13

## 1. Proposal

M1 renders `==…==` highlights but cannot create or remove them. M2 closes the
loop: select a passage, map it to exact Markdown source offsets, insert the
Obsidian marker pair, and upload the file conditionally so a concurrent edit is
caught instead of overwritten. Tapping an existing highlight removes only its
markers. The Markdown file remains the only annotation store.

## 2. Goals & Non-Goals

- Goals:
  - Map a DOM selection to a verified, single-block source range.
  - Reject cross-block, code, overlapping, and mismatched selections with a
    visible reason rather than a corrupt write.
  - Show a thumb-sized Highlight/Copy bar; highlight only with an editor token.
  - Write with `stat` → `read` → surgical splice → `upload` with `ifVersion`.
  - Serialize writes per file, show a saving state, and roll back optimistic UI
    on failure.
  - Stop on conflict and explain; no merge and no force write.
  - Remove a highlight by deleting only its two marker pairs.
  - Keep all writes unavailable offline and in viewer mode.
- Non-Goals:
  - Highlight colours, notes, tags, or overlapping highlights.
  - A sidecar annotation file or MarkIt database.
  - Offline write queue (M3).
  - Multi-block highlights; selecting across blocks is refused.
  - Editing prose, images, or search.

## Decisions

- **DOM annotations are the bridge** — M1’s `data-src-start/end` spans and
  `data-hl-start/end` marks provide the mapping; no second Markdown parser is
  needed for the rendered side.
- **Conservative verification** — a range must be inside one block, outside
  code, clear of existing marks, and its source slice must reconstruct the
  selected visible text after whitespace normalization. Refuse on any mismatch.
- **Fresh state per write** — every mutation re-stats and re-reads the file; no
  cached version is trusted. The upload uses the version from the fresh stat.
- **Mutex per path** — one mutation at a time; a second action is disabled.
- **Optimistic preview with rollback** — the mark appears immediately; a failure
  restores the previous source and shows the error.
- **Conflict is a stop** — never retry automatically or merge ranges.
- **Marker-only removal** — delete the two marker pairs at recorded offsets and
  leave the content byte-identical.
- **No offline queue** — offline writes are unavailable with a clear message.
- **Real-vdir acceptance is human-supplied** — CI uses a mocked Stratofold
  write surface; the final check needs an editor token supplied out-of-band.

## Roadmap

- [x] 01-selection: DOM selection → verified source range, block/code/overlap checks — synced — depends on: none
- [x] 02-write: selection bar, conditional create, mutex, optimistic rollback, conflict/offline states — synced — depends on: 01
- [x] 03-remove: tap-to-remove, marker-only splice, role gating, end-to-end coverage — synced — depends on: 02

Each numbered stage is a change document using `change.md`. Detail only the next
stage whose dependencies are synced.

## Final acceptance

- [x] With a real editor token, highlight a phrase, confirm only the four marker
      characters changed, and reload successfully. (Owner-confirmed; persistence
      fix verified.)
- [x] Simulate a concurrent edit and confirm the conflict message with no write.
      (Automated E2E.)
- [x] Remove the highlight and confirm the text is byte-identical apart from the
      markers. (Automated E2E.)
- [x] Confirm a viewer token offers Copy but no Highlight or Remove. (Automated
      E2E and component tests.)
