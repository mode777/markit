# 0003 — The credential is stored on the device

Status: Accepted (2026-12-13)

## Context

A static app must reconnect across launches, so the bearer token has to persist
somewhere the browser can read. The connection string bundles the origin, the
vdir id, and the token; only the token is secret. The app has no server and no
native keychain.

## Decision

After verifying a connection string, store its three parts as
`{ baseUrl, vdirId, token, vdirName, role, savedAt }` under
`markit.connection.v1` in localStorage. Discard the original `sfconn_v1_…`
string and clear the paste field. The connect screen states plainly that the
token stays on this device. A Disconnect action clears the connection and cached
documents.

The app ships no third-party JavaScript, fonts, or analytics, sets a restrictive
CSP and `Referrer-Policy: no-referrer`, and never places the token in a URL,
log, or error message.

## Consequences

- Any same-origin script injection could read the token. The mitigation is a
  small, dependency-audited bundle and no remote code, not encryption at rest.
- The credential does not roam between devices; the user pastes the string again
  on a new phone.
- Clearing site data disconnects the app. That is recoverable by re-pasting.
- Losing the device grants whoever has it the token's vdir access until the
  token is revoked in Stratofold. The connect screen should say this in one
  sentence, and the mint guidance recommends an expiry.

## Rejected alternatives

- **Session-only storage** — safest against a stolen device, but re-pasting a
  long secret on every cold start makes the app unusable as a reader.
- **IndexedDB** — same origin exposure, more code, no security gain.
- **URL fragment** — leaks into history, sync, screenshots, and link previews;
  violates Stratofold ADR 0012 and 0016.
- **WebAuthn-encrypted token** — a meaningful upgrade, but adds a platform
  ceremony and recovery problem. Revisit if the threat model includes shared
  devices.
- **A backend proxy** — out of scope for a static app and a second place to keep
  a secret.
