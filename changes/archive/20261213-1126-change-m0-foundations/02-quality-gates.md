# Change: 02-quality-gates
Status: synced
Created: 2026-12-13
Parent: change-m0-foundations

## 1. Proposal

The scaffold builds, but nothing prevents a broken type, a lint error, a broken
component, or a credential-shaped string from reaching the deployed bundle. This
stage adds the local gates that every later stage and the Pages workflow will
run: ESLint, a standalone typecheck, Vitest with a DOM, and a build-output
credential scan. It also defines the single `verify` command used by CI.

## 2. Goals & Non-Goals

- Goals:
  - `npm run lint`, `npm run typecheck`, and `npm test` each pass.
  - `npm test` executes a real component test against the app shell.
  - `npm run check:secrets` scans `dist/` and fails on credential-shaped values.
  - `npm run verify` runs the complete local gate.
  - The secret scan does not fail on a bare parser prefix such as `sf_v1_`.
- Non-goals:
  - Playwright or browser E2E (stage 05).
  - CI workflow wiring (stage 05).
  - Design tokens or PWA configuration (stages 03–04).
  - Coverage thresholds; add them once product code exists.

## 3. Added / Changed / Removed Requirements

### Added
- `QUALITY-LINT` — The project shall provide a repeatable lint command that fails on ESLint errors.
  Rationale: Later Markdown and selection code is easy to get subtly wrong.
  Fit: `npm run lint` exits 0 on the clean tree; an intentional lint error exits non-zero.
- `QUALITY-TYPECHECK` — The project shall provide a standalone TypeScript check.
  Rationale: The production build should not be the only place type errors surface.
  Fit: `npm run typecheck` exits 0 on the clean tree.
- `QUALITY-UNIT` — The project shall run component tests in a DOM environment.
  Rationale: The reader and highlight UI need a test seam without a browser.
  Fit: `npm test` runs the app-shell test under jsdom and exits 0.
- `QUALITY-SECRETS` — The build gate shall reject credential-shaped strings in the production output.
  Rationale: GitHub Pages is public and the bundle is the last place a token can leak.
  Fit: The scan passes on a clean `dist/`; a fixture containing `sfconn_v1_` or `sf_v1_` followed by a plausible payload fails.
- `QUALITY-GATE` — The project shall expose one command that runs every local gate.
  Rationale: CI and contributors should not assemble checks from memory.
  Fit: `npm run verify` runs lint, typecheck, tests, build, and the credential scan in order and fails on the first failure.

### Changed
- `PWA-SECRETS` — The scan shall detect credential-shaped occurrences (prefix plus payload), not bare parser constants; previously: the fit said it scans for `sfconn_v1_` and `sf_v1_` and fails on any match.
  Rationale: The bundled Stratofold client legitimately contains the prefix literals; a bare-prefix scan would fail every real build. The guarantee remains that no usable credential ships.

### Removed
None.

## 4. Architecture Changes

- **Tooling** — Add `eslint.config.js` (flat config, TypeScript, React hooks, React refresh), `vitest.config.ts`, `src/test/setup.ts`, and `scripts/check-secrets.mjs`.
- **Tests** — Add `src/App.test.tsx`; the app shell gains its first component test.
- **Scripts** — Add `lint`, `typecheck`, `test`, `test:watch`, `check:secrets`, and `verify`; keep `build` as `tsc -b && vite build`.
- **Secret scan** — A Node script with no dependencies walks `dist/`, reads text files, and matches `sfconn_v1_`/`sf_v1_` only when followed by at least 32 base64url payload characters. Binary and font files are skipped.
- **No product module changes** — The shell and routes are unchanged.

## 5. Risks & Mitigations

| Risk | Mitigation |
|---|---|
| The prefix scan false-positives on the future client parser | Match prefix plus payload; test with a bare prefix and with a token-shaped fixture |
| ESLint and Vitest versions drift from the Node 22.9 toolchain | Pin compatible major versions and commit `package-lock.json` |
| The secret scan gives false confidence because it only sees text | Scan every file under `dist/`, skip only known binary extensions, and report the offending path |
| `verify` becomes slow and gets skipped | Keep the gates fast; E2E remains separate |

## 6. Acceptance Criteria & Validation

- [x] AC1 `QUALITY-LINT`: ESLint passes and rejects a broken fixture — validate: `npm run lint`; create a temporary file with an unused variable and confirm non-zero, then remove it.
- [x] AC2 `QUALITY-TYPECHECK`: standalone typecheck passes — validate: `npm run typecheck`.
- [x] AC3 `QUALITY-UNIT`: the shell test runs in jsdom — validate: `npm test`.
- [x] AC4 `QUALITY-SECRETS`: the scan rejects a credential-shaped fixture and accepts a bare prefix — validate: `npm run build && npm run check:secrets`; add a temporary `dist/leak.txt` with `sf_v1_` plus 40 characters, confirm failure, replace with the bare prefix, confirm success, remove it.
- [x] AC5 `QUALITY-GATE`: the full gate passes — validate: `npm run verify`.
- [x] AC6 `PWA-SECRETS`: no credential-shaped value is present in the clean build — validate: clean `npm run build && npm run check:secrets`.

## 7. Questions & Decisions

- [x] Q1: Add Playwright now? → No; stage 05 owns the base-path browser smoke test.
- [x] Q2: Enforce coverage thresholds? → Not yet; there is almost no product code to cover.
- [x] Q3: Use ESLint 10 or 9? → ESLint 9 with flat config; it is compatible with the current Node and typescript-eslint line.
- [x] Q4: Scan for bare prefixes? → No; scan prefix plus payload so the bundled parser constant does not fail the build. The security guarantee is unchanged.
- [x] Q5: Formatting tool? → Not in M0; ESLint owns correctness. Revisit Prettier if diffs become noisy.

## 8. Implementation Plan

- [x] T1 Add ESLint and the `lint`/`typecheck` scripts — files: `eslint.config.js`, `package.json` — verify: `npm run lint`, `npm run typecheck`.
- [x] T2 Add Vitest, jsdom, Testing Library, setup, and the shell test — files: `vitest.config.ts`, `src/test/setup.ts`, `src/App.test.tsx`, `package.json` — verify: `npm test`.
- [x] T3 Add the credential scan and `verify` gate — files: `scripts/check-secrets.mjs`, `package.json` — verify: `npm run build`, `npm run check:secrets`, `npm run verify`.
