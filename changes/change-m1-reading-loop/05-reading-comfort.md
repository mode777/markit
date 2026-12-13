# Change: 05-reading-comfort
Status: synced
Created: 2026-12-13
Parent: change-m1-reading-loop

## 1. Proposal

The reader uses the M0 type scale, but the reader cannot adjust it. This stage
adds the two comfort controls promised for M1—text size and line height—stores
them on the device, and applies them live to the reader and the settings preview.
Theme and typeface choices remain M4.

## 2. Goals & Non-Goals

- Goals:
  - Offer 17–23 px text size in one-pixel steps with keyboard/touch controls.
  - Offer Compact (1.45), Comfortable (1.65), and Airy (1.85) line heights.
  - Apply changes live to reading text and a settings preview.
  - Persist preferences under `markit.prefs.v1` and restore on launch.
  - Keep the layout usable at 320 px at the largest size.
- Non-Goals:
  - Theme switching, typeface choice, margins, or font weight controls (M4).
  - Per-document overrides.
  - Server sync of preferences.
  - Changing the base type scale outside reading text.

## 3. Added / Changed / Removed Requirements

### Added
- `SETTINGS-TYPE-SIZE` — Adjust reading text size.
  MarkIt shall let the reader set reading text size from 17 to 23 px in one-pixel steps, apply it live, and show the current value.
  Rationale: Reading comfort changes with eyes, light, and device.
  Fit: Plus/minus controls change the rendered reading size and the displayed value at the bounds.
- `SETTINGS-TYPE-LEADING` — Choose line height.
  MarkIt shall offer Compact, Comfortable, and Airy line heights and apply the selection live.
  Rationale: Line spacing is as important as size for long-form reading.
  Fit: Selecting each option changes the computed reading line height.
- `SETTINGS-TYPE-PERSIST` — Keep reading preferences.
  MarkIt shall persist text size and line height on the device and restore them on launch.
  Rationale: Re-setting type on every visit defeats the purpose of a reader.
  Fit: Reloading the app restores both values and applies them before the reader is used.
- `SETTINGS-TYPE-BOUNDS` — Keep the largest size phone-safe.
  MarkIt shall avoid page-level horizontal overflow at 320 px with the maximum text size.
  Rationale: Larger type must reflow, not clip.
  Fit: A 320 px viewport at 23 px shows no horizontal page scroll.

### Changed
None.

### Removed
None.

## 4. Architecture Changes

- **Storage** — Add `src/lib/storage/preferences.ts` for `markit.prefs.v1`, with a 17–23 px size range and three line-height values; corrupt data falls back to defaults.
- **Provider** — Add `src/features/preferences/` with a context/provider that applies `--reading-size` and `--reading-leading` to the document root and writes changes immediately.
- **Settings** — Add text-size controls and a line-height radio group with a live reading preview.
- **Shell** — Wrap the app in the provider; no reader-specific state duplication.
- **No new dependency** — Native range buttons and radio inputs are sufficient.

## 5. Risks & Mitigations

| Risk | Mitigation |
|---|---|
| A corrupt preference value breaks the reader | Validate and clamp on read; fall back to 19 px / 1.65 |
| Changing the root variable affects chrome unpredictably | Apply only the reading variables; UI controls keep their own font sizes |
| Large text clips at 320 px | Test 23 px at 320 px; wrap text and avoid fixed widths |
| Settings preview and reader diverge | Both use the same CSS variables; test the computed style in E2E |
| Repeated writes on tap-and-hold | Buttons step discretely; each accepted value writes once |

## 6. Acceptance Criteria & Validation

- [x] AC1 `SETTINGS-TYPE-SIZE`: 17–23 px with live value — validate: component test clicks plus/minus and checks the output and bounds.
- [x] AC2 `SETTINGS-TYPE-LEADING`: three options apply live — validate: component test selects each and checks the persisted value.
- [x] AC3 `SETTINGS-TYPE-PERSIST`: reload retains both — validate: E2E reload and computed CSS variables.
- [x] AC4 `SETTINGS-TYPE-BOUNDS`: 320 px at 23 px has no page-level horizontal scroll — validate: E2E viewport check.
- [x] AC5: the reader uses the chosen size and leading — validate: E2E computed `.markdown` font size and line height.
- [x] AC6: lint, typecheck, unit tests, and the full gate pass — validate: `npm run verify`, `npm run test:e2e`.

## 7. Questions & Decisions

- [x] Q1: Slider or buttons? → Buttons; precise one-pixel steps and larger touch targets.
- [x] Q2: Free-form line height? → Three named choices; simpler and more legible.
- [x] Q3: Store preferences per vdir? → Device-wide; reading comfort is not vault-specific.
- [x] Q4: Theme control now? → No; M4 owns the full theme system.
- [x] Q5: Use localStorage or IndexedDB? → localStorage; the payload is tiny and read synchronously.

## 8. Implementation Plan

- [x] T1 Add preference storage and the provider — files: `src/lib/storage/preferences.ts`, `src/features/preferences/*`, `src/App.tsx` — verify: storage/provider tests.
- [x] T2 Add settings controls and preview — files: `src/features/settings/SettingsScreen.tsx`, `SettingsScreen.css` — verify: component tests.
- [x] T3 Add settings E2E and 320 px bound check — files: `tests/e2e/settings.spec.ts`, fixtures — verify: `npm run test:e2e`, `npm run verify`.
