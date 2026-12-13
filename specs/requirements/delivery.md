# Feature: Static delivery
Build and ship MarkIt as a same-origin static app under the GitHub Pages base path.

## Requirements

- `BUILD-STATIC` — Load entirely from the deployed origin.
  When the production bundle is served from `/markit/`, MarkIt shall render its shell using only same-origin assets.
  Rationale: MarkIt is a static GitHub Pages site with no backend or CDN.
  Fit: `dist/index.html` references `/markit/assets/…`; the dev server returns the shell at `/markit/`; the HTML and CSS load no third-party asset.

- `BUILD-LICENSE` — Declare and ship the MIT license.
  The distributed package shall declare the MIT license and include its text.
  Rationale: MarkIt is published under MIT.
  Fit: `package.json` has `"license": "MIT"` and the root `LICENSE` contains the MIT text.

- `BUILD-STRICT` — Reject TypeScript errors at build time.
  The production build shall compile the app under TypeScript strict mode.
  Rationale: The API boundary and Markdown source-offset code depend on strict typing.
  Fit: `npm run build` runs `tsc -b` with `"strict": true`; a type error fails the build.

- `PAGES-DEEP-LINK` — Boot client routes from the Pages 404 document.
  When a client route is requested directly from GitHub Pages, MarkIt shall return the app shell so the route can boot.
  Rationale: A home-screen shortcut or a direct link must not dead-end on a Pages 404 page.
  Fit: `dist/404.html` exists as a copy of `dist/index.html`; a local request for `/markit/read?path=…` returns 404 with the shell markup.

- `PAGES-WORKFLOW` — Gate the Pages deployment.
  The Pages workflow shall run lint, typecheck, unit tests, the production build, the credential scan, and the browser smoke test before uploading and deploying the artifact.
  Rationale: The deployed site is public; a broken or leaking build must not reach it.
  Fit: The workflow runs those steps in order, uploads `dist`, uses `pages: write` and `id-token: write`, and has a `github-pages` environment with a concurrency group.

- `PAGES-SMOKE` — Provide a local base-path server and smoke test.
  The project shall provide a local static server that serves `dist/` under `/markit/` and a command that verifies the shell, assets, manifest, service worker, and 404 fallback.
  Rationale: `vite preview` does not reproduce the Pages 404 behavior, so base-path and deep-link bugs would otherwise appear only after deploy.
  Fit: `npm run test:pages` exits 0 against a fresh build and fails when `404.html` is missing.

- `PAGES-E2E` — Smoke the phone shell in a browser.
  The project shall run a Playwright smoke test at a 390×844 viewport that loads `/markit/`, checks the shell and manifest, verifies the service-worker registration scope, and boots a deep link through the 404 fallback.
  Rationale: A static build can pass HTTP checks while failing to render on a phone.
  Fit: `npm run test:e2e` exits 0 using the local Chrome channel.

- `PAGES-SECRET-GATE` — Scan before upload.
  Parent: `PWA-SECRETS`.
  The Pages workflow shall run the credential scan on the built artifact before uploading it.
  Rationale: The artifact is what becomes public.
  Fit: `npm run verify` precedes `upload-pages-artifact`, and it includes `check:secrets`.
