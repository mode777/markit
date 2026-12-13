# 0001 — A static PWA on GitHub Pages

Status: Accepted (2026-12-13)

## Context

MarkIt needs a home that costs nothing to operate and requires no maintenance
window. Its data already lives on a Stratofold instance the user controls, and
Stratofold exposes a header-authenticated, CORS-enabled API for third-party
frontends. The primary device is a phone, and the app should be installable.

## Decision

MarkIt is a static single-page application built with Vite and React,
deployed to GitHub Pages at `/markit/`, and installable as a PWA. The browser
talks directly to the Stratofold origin embedded in the user's connection
string. There is no MarkIt backend, proxy, database, or server-side secret.

## Consequences

- Hosting is free and the attack surface is the static bundle plus the user's
  Stratofold instance.
- The access token must be held on the device, because no server can hold it.
- Availability depends on the user's Stratofold instance and on its CORS policy;
  the deployed instance allows `Authorization` from any origin.
- GitHub Pages imposes a base path, a 404 fallback for deep links, and a
  service-worker update discipline.
- No server-side rate limiting, logging, or migration path exists. The app must
  be correct entirely in the browser.

## Rejected alternatives

- **Companion server or serverless proxy** — hides the token from the browser
  but creates an operator, a secret store, and a second failure domain for an
  app whose whole value is direct access to the user's files.
- **Electron or a native shell** — better secret storage, but a store presence,
  a build pipeline per platform, and a much slower first release.
- **Hosting inside Stratofold** — convenient, but couples release cadence and
  makes MarkIt unavailable to instances that do not install it.
