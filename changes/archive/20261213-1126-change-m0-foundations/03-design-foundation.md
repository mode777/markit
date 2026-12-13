# Change: 03-design-foundation
Status: synced
Created: 2026-12-13
Parent: change-m0-foundations

## 1. Proposal

The scaffold has a bare browser look. M0 needs the visual foundation the reader
will inherit: warm paper and night tokens, self-hosted Literata, a phone-sized
type scale, safe-area padding, and a quiet shell. This stage does not build the
library or reader screens; it proves the typography and colour system on a
phone viewport.

## 2. Goals & Non-Goals

- Goals:
  - Paper and night tokens match `docs/design.md`.
  - Literata is self-hosted with normal and italic faces and the OFL license.
  - The shell uses 19 px / 1.65 reading type and a 32–36 character measure on a
    390 px phone.
  - The shell has no horizontal overflow at 320 px and respects safe areas.
  - The built app loads no third-party font or stylesheet.
- Non-Goals:
  - Theme, text-size, line-height, or typeface controls (M4).
  - The actual Markdown reading view (M1).
  - Final brand identity or custom display lettering.
  - Motion beyond the reduced-motion baseline.

## 3. Added / Changed / Removed Requirements

### Added
- `DESIGN-TOKENS` — MarkIt shall define paper and night colour tokens for paper, ink, muted ink, rules, selection, and highlight, and use them for the shell.
  Rationale: Colour is a reading comfort decision, not a per-component choice.
  Fit: `src/styles/tokens.css` declares both themes; the body background and text use the tokens; a dark system preference selects the night values.
- `DESIGN-TYPE` — MarkIt shall render reading text in self-hosted Literata at 19 px with 1.65 line height and a 32–36 character measure on a 390 px viewport.
  Rationale: The reader should feel like a pocket edition, not a web page.
  Fit: Built CSS references hashed woff2 assets; a 390 px screenshot shows the reading face and measure; the fallback stack is serif.
- `DESIGN-SELF-HOSTED` — The production app shall not request fonts, styles, or scripts from a third-party origin.
  Rationale: The app must work offline as a PWA and must not leak the reader's IP to a CDN.
  Fit: Built HTML/CSS contains no external font or stylesheet URL; the font files exist under the app origin.
- `DESIGN-PHONE` — The shell shall fit 320–430 px widths without page-level horizontal scrolling and shall respect safe-area insets.
  Rationale: The primary device is a phone in one hand.
  Fit: 320 px and 390 px screenshots show no clipped text or horizontal scroll; padding uses `env(safe-area-inset-*)`.
- `DESIGN-ACCESSIBILITY` — MarkIt shall provide a visible focus ring, a legible selection colour, and a reduced-motion baseline.
  Rationale: A reading app must remain usable with a keyboard or assistive settings.
  Fit: `:focus-visible` is defined; `::selection` uses the selection token; `prefers-reduced-motion` disables transitions and smooth scrolling.

### Changed
None.

### Removed
None.

## 4. Architecture Changes

- **Tokens** — Add `src/styles/tokens.css` with light and dark custom properties; no theme switch yet, system preference selects the palette.
- **Typography** — Add `src/styles/fonts.css` with four self-hosted Literata faces (Latin and Latin Extended, normal and italic) and `src/styles/base.css` with the reset, reading type, focus, selection, and reduced-motion rules.
- **Font assets** — Add `src/assets/fonts/*.woff2` and copy the OFL text to `public/fonts/Literata-OFL.txt`; `@fontsource-variable/literata` is the source package and is not imported at runtime.
- **Shell** — Move shell layout to `src/App.css`; the shell becomes a single centred column using the tokens.
- **Head** — Add light and dark `theme-color` variants.

## 5. Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Importing the whole Fontsource CSS pulls every Unicode subset | Copy only the four Latin/Latin-Ext faces into `src/assets/fonts` and declare them directly |
| Font weights look synthetic | Declare the variable range 200–900 for both normal and italic |
| 19 px text overflows at 320 px | Use `clamp()` gutters, `overflow-wrap`, and verify screenshots at 320 and 390 px |
| Dark tokens reduce contrast | Use the documented night values; check the shell at both preferences |
| Font license is lost in the build | Keep the OFL text in `public/fonts` and record the source package |

## 6. Acceptance Criteria & Validation

- [x] AC1 `DESIGN-TOKENS`: paper and night tokens exist and drive the shell — validate: inspect `src/styles/tokens.css`; load the shell with light and dark system preference and confirm the background/ink change.
- [x] AC2 `DESIGN-TYPE`: Literata is self-hosted and used — validate: `npm run build`, confirm `dist/assets/*.woff2`, inspect the built CSS for `Literata`, and view a 390×844 screenshot.
- [x] AC3 `DESIGN-SELF-HOSTED`: no third-party font or stylesheet request — validate: grep the built HTML/CSS for `fonts.googleapis`, `fonts.gstatic`, and external `@import`/`url(http`; expect none.
- [x] AC4 `DESIGN-PHONE`: no horizontal overflow at 320 or 390 px — validate: headless Chrome screenshots at both widths; text wraps without clipping.
- [x] AC5 `DESIGN-ACCESSIBILITY`: focus, selection, and reduced motion are defined — validate: inspect `src/styles/base.css` for `:focus-visible`, `::selection`, and `prefers-reduced-motion`.

## 7. Questions & Decisions

- [x] Q1: Import Fontsource CSS or self-host selected faces? → Copy four Latin/Latin-Ext faces; avoids shipping Cyrillic/Greek subsets.
- [x] Q2: Add a theme toggle now? → No; system preference only until M4.
- [x] Q3: Use a display face for headings? → No; Literata at weight 600 keeps a single-family book feel.
- [x] Q4: Add UI sans from a webfont? → No; system UI keeps the bundle small and the chrome native.

## 8. Implementation Plan

- [x] T1 Add the self-hosted Literata assets and OFL license — files: `src/assets/fonts/*.woff2`, `public/fonts/Literata-OFL.txt`, `src/styles/fonts.css` — verify: `npm run build` emits woff2 assets.
- [x] T2 Add tokens, base typography, and the shell layout — files: `src/styles/tokens.css`, `src/styles/base.css`, `src/App.css`, `src/index.css`, `src/App.tsx`, `index.html` — verify: screenshots at 390×844 and 320×568.
- [x] T3 Verify the built app is self-contained — files: none — verify: `npm run build`, inspect HTML/CSS, `npm run verify`.
