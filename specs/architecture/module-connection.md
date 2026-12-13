# Module: Connection
Purpose: Turn a pasted Stratofold connection string into one verified, device-local vdir session. | Code: planned `src/features/connection/`

## Responsibilities
- Parse `sfconn_v1_…` locally with `parseConnectionString` and reject malformed or unknown-version input before any request.
- Verify the credential with `tokenInfo()` and capture the vdir name, role, expiry, and token hint.
- Persist `{ baseUrl, vdirId, token, vdirName, role, savedAt }` under `markit.connection.v1`; discard the original string.
- Create and share one configured `StratofoldClient`; expose the current role to the UI.
- Disconnect: clear the stored connection, reading positions, and cached documents for that vdir.

## Interface
- `connect(value: string) → Promise<Connection>` — parse, verify, persist, return the session. Errors: `ConfigurationError` (bad string), `unauthorized` (bad/expired/revoked token), `retryable` (unreachable), `forbidden`/`notfound` (vdir inaccessible). No connection is persisted on failure.
- `restore() → Connection | null` — read and validate the stored shape without a network call. A corrupted entry is cleared.
- `verify() → Promise<TokenInfo>` — re-check the current token; used on launch and from Settings.
- `disconnect() → Promise<void>` — remove the connection and per-vdir cache/progress, then route to Connect.
- `role → "viewer" | "editor"` — the last verified role; the library and reader use it to gate write affordances.

## Relevant details
- The connection string is a bearer secret. It is read from an input, passed to the parser, and never stored, logged, or placed in navigation state.
- The token is stored in localStorage. This is accepted risk; see ADR 0003. The app ships no third-party code and sets a strict CSP.
- Viewer tokens are a real use case: the full reading experience works, but no highlight action is rendered. Server-side enforcement remains the final authority.
- The origin is a snapshot taken when the token was minted. A moved instance is handled by re-pasting a fresh string; v1 does not expose a manual origin override.
- On launch, show the cached connection immediately and verify in the background. A verification failure keeps the cached identity visible but marks the session `unauthorized` and offers Reconnect; it does not discard the vdir name before the user sees what failed.
- Errors are normalized once in this module so screens never interpret raw HTTP statuses.

## Dependencies
- Uses: Stratofold gateway, local storage, `@stratofold/client` (`parseConnectionString`, `StratofoldClient`, `ConfigurationError`).
- Used by: app shell, library, reader, highlights, settings.

## Decisions
| Date | Decision | Why | Alternatives | Status |
|---|---|---|---|---|
| 2026-12-13 | Store origin, vdir id, and token separately; never the connection string | The string is opaque and sensitive; the parts are what the client needs | Store the raw string and re-parse each launch | active |
| 2026-12-13 | Verify before persisting | Prevents a broken credential from becoming the app's remembered state | Save first, verify later | active |
