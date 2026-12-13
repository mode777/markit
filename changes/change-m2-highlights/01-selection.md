# Change: 01-selection
Status: synced
Created: 2026-12-13
Parent: change-m2-highlights

## 1. Proposal

A highlight is safe only if the browser selection maps back to the exact
Markdown source. This stage builds that mapping as a pure, testable module: take
the rendered article, a DOM selection, and the current source; return a verified
single-block range or a precise refusal. The write UI arrives in stage 02, but
every later mutation depends on this boundary.

## 2. Goals & Non-Goals

- Goals:
  - Map selection endpoints through M1’s annotated text runs to UTF-16 offsets.
  - Reject empty, outside, cross-block, code, existing-highlight, unsupported,
    and mismatched selections with a reason.
  - Trim leading/trailing source whitespace.
  - Verify that the source slice reconstructs the selected visible text.
  - Expose a short human reason for the selection bar.
- Non-Goals:
  - Any write or selection action bar (stage 02).
  - Highlight removal (stage 03).
  - Multi-block splitting.
  - Selections inside images, code, tables spanning cells, or existing marks.
  - Perfect handling of partially selected Markdown syntax; refusal is acceptable.

## 3. Added / Changed / Removed Requirements

### Added
- `HL-SOURCE-MAP` — Map a selection to source offsets.
  When the reader selects visible text in the article, MarkIt shall map the range through annotated text runs to UTF-16 source offsets inside one block.
  Rationale: The upload replaces the whole file; every unrelated byte must remain untouched.
  Fit: Selecting a plain phrase, a phrase inside emphasis, or a phrase spanning inline formatting returns the expected source slice.
- `HL-SOURCE-REFUSE` — Refuse unsafe selections with a reason.
  MarkIt shall refuse a selection that is empty, outside the article, spans blocks, intersects code or an image, overlaps an existing highlight, or cannot be reconstructed from its source slice.
  Rationale: A refused highlight is recoverable; a corrupted note is not.
  Fit: Fixtures for each case return the corresponding reason and never a range.
- `HL-SOURCE-VERIFY` — Reconstruct the selected text.
  MarkIt shall parse the candidate source slice, compare its visible text with the selected text after whitespace normalization, and accept only an exact match.
  Rationale: Offsets alone can point at the wrong bytes after a mixed-format selection.
  Fit: A slice with unmatched Markdown syntax fails; a slice with emphasis or a link inside it passes.

### Changed
None.

### Removed
None.

## 4. Architecture Changes

- **Highlights module** — Add `src/features/highlights/selection.ts` with `mapSelection(article, source, selection)`, `SelectionMapping`, and reason messages.
- **DOM contract** — Consume the existing `data-src-start/end` text spans and `data-hl-start/end` marks; no new renderer attributes.
- **Verification** — Parse the candidate slice with the existing Markdown engine and extract visible text recursively; normalize whitespace on both sides.
- **Block contract** — A selection must stay within one `p`, heading, list item, table cell, or equivalent block; cross-block is refused.
- **No UI** — The module is consumed by stage 02; stage 01 is verified by unit tests against the real renderer.

## 5. Risks & Mitigations

| Risk | Mitigation |
|---|---|
| DOM boundaries land in element nodes, not text | Resolve by intersecting annotated text runs, not by endpoint assumptions alone |
| Markdown syntax inside the range makes an exact string check fail | Compare parsed visible text, not raw source punctuation |
| A selection starts inside Markdown markers | Conservative parse comparison refuses partial syntax |
| Existing marks are selected or crossed | Reject any intersecting `mark[data-hl-start]` before producing a range |
| Code or image text is selectable | Reject intersecting `code`/`pre`/image placeholders |
| Whitespace differences cause false refusals | Trim source edges and collapse whitespace on both comparison sides |

## 6. Acceptance Criteria & Validation

- [x] AC1 `HL-SOURCE-MAP`: plain, emphasis-contained, and mixed-format selections map to the expected slices — validate: unit tests.
- [x] AC2 `HL-SOURCE-REFUSE`: cross-block, code, overlap, unsupported, and outside selections return their reasons — validate: unit tests.
- [x] AC3 `HL-SOURCE-VERIFY`: a partially selected Markdown construct is refused; a link/emphasis-containing range passes — validate: unit tests.
- [x] AC4: leading/trailing whitespace is excluded from the range — validate: unit test.
- [x] AC5: no runtime side effects or writes — validate: module review and `npm test`.

## 7. Questions & Decisions

- [x] Q1: Trust endpoint offsets or intersect runs? → Intersect annotated text runs; endpoint containers are often elements.
- [x] Q2: Compare raw source or parsed text? → Parsed visible text; raw punctuation makes valid mixed selections fail.
- [x] Q3: Allow code inside a selection? → No; conservative refusal.
- [x] Q4: Split multi-block selections? → No; M2 refuses and M3/M4 can reconsider.
- [x] Q5: Add new DOM attributes? → No; M1 already exposes all needed offsets.

## 8. Implementation Plan

- [x] T1 Add selection mapping and verification — files: `src/features/highlights/selection.ts` — verify: unit tests.
- [x] T2 Add the reason vocabulary and message helper — files: `src/features/highlights/selection.ts` — verify: unit tests.
- [x] T3 Test against the real Markdown renderer corpus — files: `src/features/highlights/selection.test.tsx` — verify: `npm test`, `npm run lint`, `npm run typecheck`.
