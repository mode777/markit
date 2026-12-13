# Change: 05-pages-delivery
Status: synced
Created: 2026-12-13
Parent: change-m0-foundations

## 1. Proposal

The app builds and registers a service worker, but GitHub Pages still needs a
delivery path: a 404 document that boots the SPA for deep links, a workflow that
runs the gates before uploading the artifact, a local server that mimics the
`/markit/` base path, and a phone-viewport browser smoke test. This stage makes
M0 deployable; the actual push and Pages deployment remain a human action.

## 2. Goals & Non-Goals

- Goals:
  - `dist/404.html` is a copy of the built shell, so direct client routes boot.
  - `npm run test:pages` serves `dist/` under `/markit/` and verifies assets,
    manifest, service worker, and the 404 fallback.
  - `npm run test:e2e` runs a Playwright smoke test at 390×844 using local Chrome.
  - The Pages workflow runs lint, typecheck, tests, build, credential scan, and
    browser smoke before uploading the artifact, then deploys.
  - The workflow has least-privilege permissions and a concurrency group.
- Non-Goals:
  - Running the deploy job; pushing and deploying are human gates.
  - Real Stratofold integration (M1).
  - Full offline/E2E suites (M3).
  - Custom domains or a Pages environment beyond `github-pages`.

## 3. Added / Changed / Removed Requirements

### Added
- `PAGES-DEEP-LINK` — Boot client routes from the Pages 404 document.
  When a client route is requested directly from GitHub Pages, MarkIt shall return the app shell so the route can boot.
  Rationale: A home-screen shortcut or a direct link must not dead-end on a Pages 404 page.
  Fit: `dist/404.html` exists as a copy of `dist/index.html`; a local request for `/markit/read?path=…` returns 404 with the shell markup.
- `PAGES-WORKFLOW` — Gate the Pages deployment.
  The Pages workflow shall run lint, typecheck, unit tests, the production build, the credential scan, and the browser smoke test before uploading and deploying the artifact.
  Rationale: The deployed site is public; a broken or leaking build must not reach it.
  Fit: The workflow file contains those steps in order, uploads `dist`, uses `github-pages` environment permissions, and has a concurrency group.
- `PAGES-SMOKE` — Provide a local base-path server and smoke test.
  The project shall provide a local static server that serves `dist/` under `/markit/` and a command that verifies the shell, assets, manifest, service worker, and 404 fallback.
  Rationale: `vite preview` does not reproduce the Pages 404 behavior, so base-path and deep-link bugs would otherwise appear only after deploy.
  Fit: `npm run test:pages` exits 0 against a fresh build and fails if `404.html` is missing.
- `PAGES-E2E` — Smoke the phone shell in a browser.
  The project shall run a Playwright smoke test at a 390×844 viewport that loads `/markit/`, checks the shell and manifest, verifies the service-worker registration scope, and boots a deep link through the 404 fallback.
  Rationale: A static build can pass HTTP checks while failing to render on a phone.
  Fit: `npm run test:e2e` exits 0 using the local Chrome channel.
- `PAGES-SECRET-GATE` — Scan before upload.
  Parent: `PWA-SECRETS`.
  The Pages workflow shall run the credential scan on the built artifact before uploading it.
  Rationale: The artifact is what becomes public.
  Fit: `npm run verify` precedes `upload-pages-artifact`, and it includes `check:secrets`.

### Changed
None.

### Removed
None.

## 4. Architecture Changes

- **Build** — Add a `postbuild` script that copies `dist/index.html` to `dist/404.html`; the copied document keeps the `/markit/` asset URLs.
- **Local server** — Add `scripts/serve-dist.mjs` with a `createPagesServer()` export; it maps `/markit/*` to `dist/*`, serves `index.html` for the base directory, and returns `404.html` with status 404 for unknown paths.
- **Smoke** — Add `scripts/smoke-pages.mjs` that starts the server on an ephemeral port and asserts base, asset, manifest, service-worker, and deep-link behavior.
- **E2E** — Add `playwright.config.ts` and `tests/e2e/shell.spec.ts`; Playwright uses the installed Chrome channel and starts the Pages server.
- **CI** — Add `.github/workflows/pages.yml` with build, verify, Playwright, upload, and deploy jobs; no runtime secret is used.
- **Commands** — Add `test:pages` and `test:e2e`; `verify` includes the local Pages smoke test.

## 5. Risks & Mitigations

| Risk | Mitigation |
|---|---|
| GitHub Pages serves 404.html without the right base URL | Copy the built index after Vite has rewritten assets; assert asset URLs in the smoke test |
| The local server behaves differently from Pages | Mimic the base path and 404 status; keep the server only for tests |
| Playwright downloads browsers in CI | Use the `chrome` channel already present on the runner and locally |
| The workflow deploys an unverified artifact | Run `npm run verify` and `npm run test:e2e` before upload; deployment needs the build job |
| The workflow itself is invalid | Parse the YAML locally and review the action versions before pushing |
| A stale `dist/` hides a missing build | Run the smoke test only after a fresh `npm run build` |

## 6. Acceptance Criteria & Validation

- [x] AC1 `PAGES-DEEP-LINK`: 404 fallback exists and boots — validate: `npm run build`; `test -f dist/404.html`; `npm run test:pages` returns 404 with shell HTML for a deep route.
- [x] AC2 `PAGES-SMOKE`: base-path server checks pass — validate: `npm run test:pages`.
- [x] AC3 `PAGES-E2E`: browser smoke passes — validate: `npm run test:e2e`.
- [x] AC4 `PAGES-WORKFLOW`: workflow gates and deploys — validate: parse `.github/workflows/pages.yml`; confirm verify and test steps precede upload, `pages: write`/`id-token: write` permissions, and the `github-pages` environment.
- [x] AC5 `PAGES-SECRET-GATE`: no credential-shaped value is uploaded — validate: `npm run verify` runs `check:secrets` on the built artifact.
- [x] AC6: the full local gate passes — validate: `npm run verify`.

## 7. Questions & Decisions

- [x] Q1: Copy `index.html` to `404.html` or generate a separate 404 page? → Copy; the router will own the route once M1 adds it.
- [x] Q2: Use Playwright's bundled Chromium or the installed Chrome? → Installed `chrome` channel; avoids a browser download and matches the local browser.
- [x] Q3: Run the browser test in `verify`? → Keep it separate; `verify` stays fast and browser-free, CI runs both.
- [x] Q4: Deploy on every push? → Yes, after gates, but only from `main`; manual dispatch is also allowed.
- [x] Q5: Push the workflow in this stage? → No; the change stops before push. Deployment is a human action.

## 8. Implementation Plan

- [x] T1 Add the 404 copy, Pages server, and smoke command — files: `scripts/copy-404.mjs`, `scripts/serve-dist.mjs`, `scripts/smoke-pages.mjs`, `package.json` — verify: `npm run build`, `npm run test:pages`.
- [x] T2 Add Playwright and the phone shell smoke — files: `playwright.config.ts`, `tests/e2e/shell.spec.ts`, `package.json`, `.gitignore` — verify: `npm run test:e2e`.
- [x] T3 Add the Pages workflow and run the full gate — files: `.github/workflows/pages.yml` — verify: parse YAML, `npm run verify`.
