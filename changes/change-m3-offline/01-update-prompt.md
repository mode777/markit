# Change: 01-update-prompt
Status: synced
Created: 2026-12-13
Parent: change-m3-offline

## 1. Proposal

The service worker already registers in prompt mode, but there is no UI to accept a waiting worker. Returning readers can stay on an old build indefinitely—this just caused a real M2 support issue. This stage owns registration through the PWA React hook and adds one small, non-blocking update banner.

## 2. Goals & Non-Goals

- Goals:
  - Register the service worker through `virtual:pwa-register/react`.
  - Show a top banner when a new version is waiting.
  - Update only on **Update** or the next launch; Later dismisses without activating.
  - Keep the app functional while the banner is visible.
  - Preserve the `/markit/` scope and manifest injection.
- Non-Goals:
  - Offline document cache (stage 03).
  - Install UI (stage 02).
  - Background sync or silent activation.

## 3. Added / Changed / Removed Requirements

### Added
None. This implements `PWA-UPDATE` and removes the unowned auto-registration path.

### Changed
None.

### Removed
None.

## 4. Architecture Changes

- **Vite PWA** — Set `injectRegister: null`; the app owns registration.
- **Hook** — Add `UpdatePrompt` using `useRegisterSW`; `needRefresh` drives a fixed top banner.
- **App** — Mount the prompt outside routes so it appears on every screen.
- **Tests** — Stub the virtual module for the test environment; unit-test Update/Later and the hidden default.

## 5. Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Disabling auto-registration leaves no worker | App hook registers on mount; keep the existing E2E registration assertion |
| Banner interrupts reading | Small top banner, no modal, not fixed over text content; Later dismisses |
| Silent update mixes assets | `registerType: "prompt"`; only `updateServiceWorker(true)` activates |
| Virtual module types missing | Add `vite-plugin-pwa/react` to TypeScript types and a Vitest alias stub |

## 6. Acceptance Criteria & Validation

- [x] AC1 `PWA-UPDATE`: a waiting worker produces a visible banner — validate: mocked-hook component test.
- [x] AC2: Update calls `updateServiceWorker(true)`; Later does not — validate: component test.
- [x] AC3: no banner without a waiting worker — validate: component test/default render.
- [x] AC4: the service worker still registers in the production build — validate: build plus existing Playwright shell test.
- [x] AC5: lint, typecheck, unit tests, build pass — validate: `npm run verify`.

## 7. Questions & Decisions

- [x] Q1: Banner or modal? → Banner; updates are not a blocking decision.
- [x] Q2: Top or bottom? → Top, clear of the mobile browser toolbar and selection bar.
- [x] Q3: Auto-activate on next launch? → Prompt only; do not silently skip waiting.
- [x] Q4: Show “offline ready”? → Not in this stage; M3 stage 03 owns the offline signal.

## 8. Implementation Plan

- [x] T1 Switch registration ownership to the virtual React hook and add type support — files: `vite.config.ts`, `tsconfig.app.json`, `vitest.config.ts`, test stub — verify: `npm run build`, `npm run typecheck`.
- [x] T2 Add the update prompt and app mount — files: `src/features/pwa/UpdatePrompt.tsx`, `UpdatePrompt.css`, `src/App.tsx` — verify: component tests.
- [x] T3 Verify registration remains intact — files: none — verify: `npm run test:e2e`, `npm run verify`.
