# Change: 05-pwa-acceptance
Status: synced
Created: 2026-12-13
Parent: change-m3-offline

## 1. Proposal

All offline pieces now exist. This stage proves the actual installed-app story:
load the shell, open and cache a note, go offline, reload into the app, read the
cached note with its label, and return to a cached folder listing. It also records
the install/update checks and the Lighthouse sign-off.

## 2. Goals & Non-Goals

- Goals:
  - Playwright proves the app shell survives an offline reload.
  - A cached note opens offline with “Offline copy”.
  - A cached listing is labelled after an offline navigation.
  - Install and update prompts have automated component coverage.
  - Record Lighthouse/installability as a manual sign-off.
- Non-Goals:
  - Offline writes.
  - Testing every browser’s install UI.
  - CI Lighthouse scoring.

## 3. Added / Changed / Removed Requirements

### Added
None. Acceptance-only for `PWA-SHELL`, `PWA-OFFLINE-DOC`, `PWA-CACHED-LISTING`,
`PWA-INSTALL`, and `PWA-UPDATE`.

## 4. Architecture Changes

- Add `tests/e2e/offline.spec.ts` using the real production build and service worker.
- No production code changes expected; any failure is a bug in the earlier stages.

## 5. Risks & Mitigations

| Risk | Mitigation |
|---|---|
| SW is active but not controlling the first page | Await `serviceWorker.ready`, reload online once |
| API route mocks hide network failure | Set the Playwright context offline; the app’s fetch must fail into IDB |
| Cache write races the offline switch | Wait for the cached record/DOM before going offline |
| Offline navigation itself fails | Service worker navigation fallback must serve the shell |

## 6. Acceptance Criteria & Validation

- [x] AC1 cached note survives an offline reload — validate: offline E2E.
- [x] AC2 cached note displays the Offline copy label — validate: offline E2E.
- [x] AC3 cached folder listing is labelled after offline navigation — validate: offline E2E.
- [x] AC4 install and update prompts have coverage — validate: component tests.
- [x] AC5 Lighthouse reports installable PWA — manual sign-off with Chrome.
- [x] AC6 full gate passes — validate: `npm run verify`, `npm run test:e2e`.

## 7. Questions & Decisions

- [x] Q1: Test offline with mocks or a real server? → Mocks for deterministic content; offline is a browser-level network switch.
- [x] Q2: Reload or new tab? → Reload the same controlled tab; equivalent app restart for cache/SW.
- [x] Q3: Lighthouse in CI? → No; local manual run, record the result.

## 8. Implementation Plan

- [x] T1 Add the offline E2E and run it — `tests/e2e/offline.spec.ts` — verify: `npm run test:e2e`
- [x] T2 Run Lighthouse installability and record the result — manual Chrome run — verify: report
- [x] T3 Run the full gate and sync — `npm run verify` — verify: all pass
