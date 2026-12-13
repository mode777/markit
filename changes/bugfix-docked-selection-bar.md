# Bugfix: docked selection bar
Status: doing
Created: 2026-12-13

## 1. Symptom
- Observed: On iOS Safari, selecting text near the bottom of a note puts MarkIt's
  Highlight/Copy bar immediately above the selection, in the same band as the
  native Copy / Look Up / Translate edit menu. The native menu is drawn above
  the web view and covers or crowds the bar, so the action is awkward to reach.
- Expected: While a selection exists, the selection actions stay reachable and
  are never covered by the platform edit menu. Source: `HL-WRITE-UI` and the
  reader's "chrome is transient; text is permanent" design rule.
- Reproduce: iPhone Safari, open a note, select a phrase in the lower half of
  the screen. A native edit menu appears over the anchored action bar.

## 2. Root Cause
`e77ff21` anchors both transient bars to the selection. `actionBarStyle` falls
back to placing the bar immediately above the selection when there is no room
below. That is exactly where WebKit puts its edit menu by default, and the
native UIKit overlay cannot be outranked by a web z-index.
Evidence: `actionBarStyle` and the `HighlightBar` call in
`src/features/reader/ReaderScreen.tsx` before this fix; commit `e77ff21`; the
browser menu is native, not DOM. Same cause elsewhere: the remove bar is
anchored too, but it is opened by a tap and has no concurrent native edit menu.

## 3. Proof
- Test: `src/features/reader/ReaderHighlighting.test.tsx` › `docks the selection
  actions at the bottom of the viewport` — run:
  `npx vitest run src/features/reader/ReaderHighlighting.test.tsx`
- Failure before fix: the assertion `toHaveClass("selection-bar--dock")`
  received `selection-bar`. The component still rendered
  `style={actionBarStyle(selectionAnchor)}`, the anchoring path that places the
  bar in the platform menu's band.
- [x] Confirmed red for the stated root cause

## 4. Fix Plan
- [x] T1 Add the failing regression test — files:
      `src/features/reader/ReaderHighlighting.test.tsx` — verify:
      `npx vitest run src/features/reader/ReaderHighlighting.test.tsx`
- [x] T2 Add a `visualViewport` bottom-inset helper and hook, and publish
      `--dock-bottom-offset` from the reader root — files:
      `src/features/reader/useDockOffset.ts`,
      `src/features/reader/useDockOffset.test.ts` — verify:
      `npx vitest run src/features/reader/useDockOffset.test.ts`
- [x] T3 Dock the selection bar and remove its selection anchoring — files:
      `src/features/highlights/HighlightBar.tsx`,
      `src/features/highlights/HighlightBar.css`,
      `src/features/reader/ReaderScreen.tsx` — verify:
      `npx vitest run src/features/reader/ReaderHighlighting.test.tsx`
- [x] T4 Reserve reader bottom space so the last line clears the dock — files:
      `src/features/reader/ReaderScreen.css` — verify: phone-viewport E2E.
- [x] T5 Add the phone geometry test and update the design/product docs — files:
      `tests/e2e/highlighting.spec.ts`, `docs/design.md`,
      `docs/product.md` — verify: `npm run test:e2e`.
- [x] T6 Run the full gate — validate: `npm run verify`.

Implementation notes:
- `useDockOffset(element)` uses a callback ref, not a ref object, so a reader
  element mounted after a redirect still gets the listener. It writes
  `--dock-bottom-offset` directly and does not re-render on viewport changes.
- The dock subtracts the browser-chrome offset from the safe-area padding, so
  the toolbar offset is not counted twice.
- The full local gate passed: 25 files, 180 tests, build, secret scan, Pages
  smoke. The browser E2E ran on the Linux build server (the toolbox image has
  no usable Chrome): 17/17, including 390×844 and 320×568 geometry.

## 5. Spec Impact
- Changed: `HL-WRITE-UI` — when an editor selects text, MarkIt shall dock the
  Highlight and Copy actions at the bottom of the visual viewport, above the
  platform browser chrome, and a viewer shall see Copy only; previously the
  action was available "where the selection is".
- Architecture: `HighlightBar` uses `visualViewport` and safe-area insets to
  stay above iOS browser chrome. The docked position is deliberate: the native
  selection menu occupies the space next to the selection and cannot be
  suppressed from a PWA.

## 6. Risks & Regressions
| Risk | Mitigation |
|---|---|
| `visualViewport` inset double-counts the home indicator | Padding subtracts the dock offset from `env(safe-area-inset-bottom)`; verify on a real iPhone in Safari and standalone |
| The dock covers the last line | `.reader__main` reserves 120 px plus the safe area |
| The dock is farther from the selection on tall screens | Phone-first reach is the point; the bar stays visible while selecting |
| iOS cannot be reproduced in jsdom or Chromium | Unit-test the dock contract; device check is a final acceptance step |
| Existing memory note says to anchor bars | This bugfix supersedes that note; update it in `nsx-retro` after sync |

## 7. Acceptance & Validation
- [x] AC1: Proof test passes — validate:
      `npx vitest run src/features/reader/ReaderHighlighting.test.tsx`
- [x] AC2: No regressions — validate: `npm run verify` (25 files, 180 tests,
      build, secret scan, Pages smoke)
- [x] AC3: Phone geometry at 390×844 and 320×568 — validate:
      `npx playwright test` on the build server (17/17)
- [ ] AC4: Real-device check — select a low phrase in iOS Safari; the native
      menu may sit next to the text, but the dock remains visible and tappable.

## 8. Questions & Decisions
- [x] Q1: Which placement? → Bottom-docked shelf; chosen by the user; why: the
      platform edit menu cannot be suppressed, and the bottom edge is the
      thumb-reachable, collision-free zone.
- [x] Q2: Keep the remove bar anchored? → Yes; it is tap-triggered and has no
      competing native menu, so it stays contextual.
