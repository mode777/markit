# Change: 02-write
Status: synced
Created: 2026-12-13
Parent: change-m2-highlights

## 1. Proposal

Selection mapping is ready. This stage exposes it through a thumb-sized action
bar and makes the first real file mutation: insert `==` around a verified range,
upload conditionally, and roll back the optimistic mark if the write fails. It
also enforces editor-only/write-online behavior and serializes mutations per
file.

## 2. Goals & Non-Goals

- Goals:
  - Show Highlight/Copy for an editor selection; Copy only for a viewer.
  - Insert markers with `stat` → `read` → splice → `upload` with `ifVersion`.
  - Keep the UI immediate via an optimistic mark; restore it on failure.
  - Serialize writes per path; disable the action while saving.
  - Stop on stale/conflict; offer Reload. Map unauthorized, forbidden,
    not-found, network, and server failures to actionable messages.
  - Keep writes unavailable offline.
- Non-Goals:
  - Removing highlights (stage 03).
  - Offline queue.
  - Highlight colours/notes.
  - Selection across blocks or code.

## 3. Added / Changed / Removed Requirements

### Added
- `HL-WRITE-UI` — Offer highlight actions on a selection.
  When an editor selects text, MarkIt shall show Highlight and Copy actions; a viewer shall see Copy only.
  Rationale: The action must be available where the selection is, with the role enforced.
  Fit: Editor fixture shows both actions; viewer fixture shows only Copy.
- `HL-WRITE-OPTIMISTIC` — Preview the mark, roll back on failure.
  On Highlight, MarkIt shall show the marker immediately; if the write fails, it shall restore the prior source and show the failure.
  Rationale: Upload latency should not make the reader feel unresponsive, but a failed mark must not lie about the file.
  Fit: Success leaves the mark; a rejected upload restores the unmarked source and displays the error.

### Changed
None.

### Removed
None.

## 4. Architecture Changes

- **Write module** — Add `src/features/highlights/write.ts`: `createHighlight`, `insertMarkers`, `withFileLock` (internal), fresh-state checks, conditional upload, and typed errors.
- **Action bar** — Add `src/features/highlights/HighlightBar.tsx` with Highlight/Copy, refusal reasons, saving state, error action, and pointerdown protection for the selection.
- **Reader wiring** — Listen to `selectionchange`, map through `mapSelection`, render the bar, optimistically replace the parsed document, re-read on conflict, and clear the bar on success.
- **Role/online gating** — Read the role from connection context; listen to online/offline events; disable Highlight when unavailable.
- **No version cache** — Every write re-stats and compares the fresh full source with the reader source; a mismatch is a conflict.
- **Mutex** — A per-path promise chain prevents two mutation sequences from racing.

## 5. Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Optimistic mark remains after a failed upload | Keep the base source and restore it in the catch; test a 412 |
| Two quick highlights race | Per-path mutex and disabled action while saving |
| Fresh server text shifted the offsets | Compare the full fresh source to the reader source; stop on any mismatch |
| Selection is lost when tapping the bar | Prevent pointerdown default on the bar |
| Viewer or offline still sees an executable action | Hide for viewer; disable and explain offline |
| Error copy exposes server internals | Map failure kinds to short app copy |

## 6. Acceptance Criteria & Validation

- [x] AC1 `HL-OFFER` + `HL-WRITE-UI`: editor actions, viewer Copy only — validate: component and E2E tests.
- [x] AC2 `HL-WRITE`: only marker bytes change and upload uses `ifVersion` — validate: unit test and mocked E2E; source assertion.
- [x] AC3 `HL-WRITE-OPTIMISTIC`: success persists; conflict restores — validate: unit/component tests and E2E.
- [x] AC4 `HL-CONFLICT`: conflict shows Reload and no write — validate: E2E concurrent-edit test.
- [x] AC5 `HL-SERIAL`: concurrent creates serialize — validate: unit test of the write module/mutex (or manual code review).
- [x] AC6 `HL-OFFLINE`: no write while offline and an explanation — validate: unit test and UI code path.
- [x] AC7: fresh source mismatch stops before upload — validate: unit stale test.
- [x] AC8: lint, typecheck, unit tests pass — validate: `npm run lint`, `npm run typecheck`, `npm test`.

## 7. Questions & Decisions

- [x] Q1: Optimistic or wait for upload? → Optimistic with rollback; immediate feedback is core to the reader.
- [x] Q2: Compare range slice or full source? → Full source; any concurrent edit makes offsets untrustworthy.
- [x] Q3: Where does the bar live? → Fixed above the bottom safe area, outside the article, so it never scrolls away.
- [x] Q4: Retry automatically? → No; conflict requires Reload, other failures expose the action again.
- [x] Q5: Content type? → Markdown blob; the client transport sets its own request headers.

## 8. Implementation Plan

- [x] T1 Add the write protocol and marker helpers — files: `src/features/highlights/write.ts`, tests — verify: unit tests.
- [x] T2 Add the selection action bar and reader wiring — files: `HighlightBar.tsx`, `HighlightBar.css`, `ReaderScreen.tsx` — verify: component tests.
- [x] T3 Add mocked create/conflict/viewer E2E — files: `tests/e2e/fixtures.ts`, `tests/e2e/highlighting.spec.ts` — verify: `npm run test:e2e`.
