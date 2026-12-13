# Change: 02-install-entry
Status: synced
Created: 2026-12-13
Parent: change-m3-offline

## 1. Proposal

The manifest is installable, but there is no deliberate install path. This stage
captures `beforeinstallprompt` at app startup and adds an Install section in
Settings. Android/Chromium gets the native prompt; iOS gets Safari’s Share →
Add to Home Screen instructions; other browsers get a menu hint.

## 2. Goals & Non-Goals

- Goals:
  - Capture `beforeinstallprompt` once, app-wide, before Settings opens.
  - Offer Install MarkIt when the browser can prompt.
  - Show iOS Safari instructions where the prompt is unavailable.
  - Show a generic browser-menu hint elsewhere.
  - Report installed state without prompting an installed app.
- Non-Goals:
  - A global install interstitial.
  - Detecting every browser’s install menu.
  - App-store packaging.

## 3. Added / Changed / Removed Requirements

### Added
None. This implements `PWA-INSTALL` and its refinements.

## 4. Architecture Changes

- Add `InstallProvider` at the app root to capture the browser event once.
- Add `InstallSection` to Settings.
- Detect standalone mode and iOS; never throw when `matchMedia` is unavailable.

## 5. Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Prompt event fires before Settings mounts | Provider is mounted at app root |
| iOS has no prompt event | Explicit Safari instructions |
| Prompt dismissed | Keep the section; event may fire again later |
| Already installed | Standalone detection and `appinstalled` hide the action |

## 6. Acceptance Criteria & Validation

- [x] AC1 prompt event is captured and prevented from auto-showing — validate: provider test.
- [x] AC2 accepting installs and reports installed — validate: provider test.
- [x] AC3 iOS shows Safari instructions — validate: component test.
- [x] AC4 generic browsers show a menu hint — validate: component test.
- [x] AC5 Settings renders the section — validate: settings tests, `npm run verify`.

## 7. Questions & Decisions

- [x] Q1: Interstitial? → No; Settings only.
- [x] Q2: Where capture? → App-root provider.
- [x] Q3: Install on iOS Chrome? → Direct to Safari; iOS Chrome cannot install a web app to the home screen reliably.

## 8. Implementation Plan

- [x] T1 Add install context/provider and standalone/iOS detection — `src/features/pwa/InstallProvider.tsx`, `installContext.ts`, `useInstall.ts`
- [x] T2 Add Settings install section — `InstallSection.tsx`, `SettingsScreen.tsx`
- [x] T3 Add tests — `InstallSection.test.tsx`, settings wrappers — `npm test`
