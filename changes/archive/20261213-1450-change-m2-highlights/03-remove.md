# Change: 03-remove
Status: synced
Created: 2026-12-13
Parent: change-m2-highlights

## 1. Proposal

The last M2 behavior is removal: tap an existing mark, confirm, and delete only
its two marker pairs with the same fresh-state conditional write used for
creation. The selection remains readable, the source stays byte-identical apart
from the markers, and a conflict restores the mark.

## 2. Goals & Non-Goals

- Goals:
  - Open a Remove highlight action by tapping a mark.
  - Delete only the two marker pairs at the recorded offsets.
  - Reuse the per-file mutex, fresh source check, optimistic rollback, offline
    guard, and typed failure copy.
  - Offer Cancel and keep the mark when the write fails.
  - Hide removal from viewer tokens.
- Non-Goals:
  - Colours, notes, or overlapping highlights.
  - Removing multiple highlights at once.
  - Offline queue.
  - Editing the highlighted text itself.

## 3. Added / Changed / Removed Requirements

### Added
None. This stage implements the existing `HL-REMOVE`, `HL-READONLY`,
`HL-SERIAL`, `HL-CONFLICT`, `HL-OFFLINE`, and `HL-FEEDBACK-*` requirements.

### Changed
None.

### Removed
None.

## 4. Architecture Changes

- **Remove bar** — Add `src/features/highlights/RemoveHighlightBar.tsx` using the selection-bar styles.
- **Reader tap path** — Clicking a mark opens the remove bar instead of toggling chrome; viewer taps are inert.
- **Removal write** — Use `deleteHighlight` with the current source and marker offsets; optimistic removal, restore on failure, same reload/settings/library actions.
- **No new storage** — Mark offsets are rebuilt from the rendered file on each load.

## 5. Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Wrong markers are removed | Marker offsets come from the current mark; the fresh source check compares the full file before splicing |
| A failed removal loses the mark | Optimistic removal is reverted from the base source |
| Viewer sees a destructive action | The remove bar renders only for editor tokens |
| Offline removal appears available | Online state disables the action and explains |
| A tap on a mark toggles chrome | Mark handling returns before the chrome toggle |

## 6. Acceptance Criteria & Validation

- [x] AC1 `HL-REMOVE`: tapping a mark removes only its markers — validate: component and E2E tests; reload persists.
- [x] AC2 `HL-CONFLICT`: a conflict keeps the mark and shows Reload — validate: E2E failure injection.
- [x] AC3 `HL-READONLY`: viewer taps do not offer removal — validate: component test.
- [x] AC4 `HL-OFFLINE`: offline remove is disabled with a message — validate: code path/unit online guard.
- [x] AC5: no unrelated source bytes change — validate: E2E document assertion and `removeMarkers` unit test.
- [x] AC6: full gate passes — validate: `npm run verify`, `npm run test:e2e`.

## 7. Questions & Decisions

- [x] Q1: Confirm before removal? → Show the action bar with Cancel; removal itself is one explicit tap.
- [x] Q2: Remove immediately or optimistically? → Optimistically with rollback, matching creation.
- [x] Q3: Reuse the selection bar style? → Yes; one visual language and safe-area behavior.
- [x] Q4: Allow removing a highlight while offline? → No; explain and disable.
- [x] Q5: Can a viewer copy a highlighted phrase? → Selection copy remains available; removal does not.

## 8. Implementation Plan

- [x] T1 Add the remove action bar — files: `src/features/highlights/RemoveHighlightBar.tsx` — verify: component test.
- [x] T2 Wire mark taps, optimistic removal, conflict restore, and role/offline gating — files: `src/features/reader/ReaderScreen.tsx` — verify: component tests.
- [x] T3 Add remove and removal-conflict E2E — files: `tests/e2e/fixtures.ts`, `tests/e2e/highlighting.spec.ts` — verify: `npm run test:e2e`.
