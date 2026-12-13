# Change: 01-connection
Status: synced
Created: 2026-12-13
Parent: change-m1-reading-loop

## 1. Proposal

M0 ships a static shell with no data access. The reader cannot begin until it can
hold one verified Stratofold vdir session. This stage adds the route skeleton, the
connection lifecycle (parse locally, verify, persist, restore, disconnect), a
phone-sized connect screen, and a minimal settings screen. Library and reader
content arrive in later M1 stages.

## 2. Goals & Non-Goals

- Goals:
  - Add client routing under the `/markit/` base with connect, library, reader,
    and settings paths; direct routes work through the Pages 404 shell.
  - Parse `sfconn_v1_…` locally, verify with `tokenInfo()`, and persist only the
    origin, vdir id, token, vdir name, role, and saved time.
  - Restore a saved connection on launch and route to the library; route to
    connect when disconnected.
  - Show the vdir name and role, disclose device storage, and allow disconnect.
  - Distinguish malformed, unauthorized, forbidden, not-found, and network errors.
- Non-Goals:
  - Listing folders or reading documents (stages 02–04).
  - Highlight controls or writes (M2).
  - Offline document cache (M3).
  - Full theme/typeface settings (M4).

## 3. Added / Changed / Removed Requirements

### Added
- `APP-ROUTES` — Route the app under the Pages base.
  When a client route is opened directly or navigated to, MarkIt shall render the matching screen under `/markit/` and redirect to `/connect` when a connection is required but absent.
  Rationale: Deep links and refreshes must work on GitHub Pages, and no data screen may render without a credential.
  Fit: `/markit/` routes to connect when disconnected and to the library when connected; `/markit/settings` and `/markit/read?path=…` boot through the 404 shell.
- `SETTINGS-CONNECTION` — Show and manage the device connection.
  While a connection exists, MarkIt shall show the vdir name, token role, and a disconnect action in Settings.
  Rationale: The user needs a place to confirm what the app can access and to remove the token.
  Fit: Settings shows the verified vdir/role and disconnecting clears the token and returns to connect.

### Changed
None.

### Removed
None.

## 4. Architecture Changes

- **Routing** — Add React Router with `basename` derived from `BASE_URL`; routes `/connect`, `/browse`, `/read`, `/settings`, and a `/` redirect based on connection state. Placeholder library/reader screens are replaced by later stages.
- **Connection module** — Add `src/features/connection/` with a provider, typed errors, connect screen, and a `useConnection` hook.
- **Storage** — Add `src/lib/storage/connection.ts` for `markit.connection.v1` validation, read/write/clear, and reading-state clear. The raw connection string is never stored.
- **Client** — Add `@stratofold/client`; create one `StratofoldClient` from the saved parts. `tokenInfo()` is the only network call in this stage.
- **Settings** — Add a minimal settings screen with connection status, role, and disconnect; reading controls follow in stage 05.
- **Layout** — Add shared screen/control styles for buttons, fields, errors, and phone gutters.

## 5. Risks & Mitigations

| Risk | Mitigation |
|---|---|
| A token leaks through URL state or logs | Never put the connection string or token in navigation state; tests scan storage and URLs |
| A saved connection is invalid JSON or shape | Validate every field on read; clear the key and show connect on corruption |
| Verification failure persists a bad token | Persist only after `tokenInfo()` succeeds; test 401/403/404 |
| BrowserRouter basename breaks on Pages | Derive from `import.meta.env.BASE_URL`, test `/markit/read` through the Pages 404 shell |
| Clipboard read is unavailable | Fall back to focusing the textarea; pasting manually always works |
| User cannot leave a dead connection | Settings always exposes disconnect; library errors later link back |

## 6. Acceptance Criteria & Validation

- [x] AC1 `CONNECT-PARSE`: malformed strings fail locally — validate: component test asserts an inline error and zero fetch calls.
- [x] AC2 `CONNECT-DISCLOSE`: device-storage copy is visible — validate: component test finds the disclosure before Connect.
- [x] AC3 `CONNECT-VERIFY`: a valid token is verified before saving; an invalid one is not saved — validate: provider tests with mocked `tokenInfo()` success and 401.
- [x] AC4 `CONNECT-PERSIST`: only parts are stored and restore works — validate: localStorage contains no `sfconn_v1_`; remount restores the connection.
- [x] AC5 `CONNECT-ROLE`: role is stored and shown — validate: viewer and editor fixtures display the correct role.
- [x] AC6 `CONNECT-DISCONNECT`: disconnect clears state — validate: settings test disconnects; storage key and reading state are absent; connect screen shows.
- [x] AC7 `CONNECT-FAILURE`: failure classes differ — validate: tests cover malformed, unauthorized, forbidden, not-found, and network copy.
- [x] AC8 `CONNECT-SECRET`: no credential in observable surfaces — validate: URL/history assertions, secret scan, `npm run verify`.
- [x] AC9 `APP-ROUTES`: direct routes redirect correctly — validate: route tests for `/`, `/browse`, `/settings`; `npm run test:e2e` deep-link smoke.
- [x] AC10 `SETTINGS-CONNECTION`: settings shows vdir and role and disconnects — validate: settings component test.

## 7. Questions & Decisions

- [x] Q1: Add routing now? → Yes; connection gating needs it, and the Pages 404 shell already exists.
- [x] Q2: Verify on every launch? → Verify at connect; restored sessions validate on their first library request. A failed request offers reconnect.
- [x] Q3: Store the connection string? → No; store its parts only, per ADR 0003.
- [x] Q4: Where does disconnect live? → Settings, with an inline confirm; no modal.
- [x] Q5: Add a reader placeholder? → Yes, so routes and deep links are testable before stage 04.
- [x] Q6: Use memory or browser routing? → Browser routing with the base path; memory routing is test-only.

## 8. Implementation Plan

- [x] T1 Add routing, dependency setup, and placeholder screens — files: `src/app/`, `src/App.tsx`, `package.json` — verify: `npm run build`.
- [x] T2 Add connection storage and provider — files: `src/lib/storage/connection.ts`, `src/features/connection/errors.ts`, `src/features/connection/ConnectionProvider.tsx` — verify: unit tests and `npm run typecheck`.
- [x] T3 Add the connect screen — files: `src/features/connection/ConnectScreen.tsx`, `src/features/connection/ConnectScreen.css`, shared control styles — verify: component tests.
- [x] T4 Add the settings screen with role and disconnect — files: `src/features/settings/SettingsScreen.tsx`, `src/features/settings/SettingsScreen.css` — verify: component tests.
- [x] T5 Update the shell and browser smoke tests — files: `src/App.test.tsx`, `tests/e2e/shell.spec.ts` — verify: `npm test`, `npm run test:e2e`, `npm run verify`.
