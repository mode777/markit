# System architecture

## Context

| Neighbour | Direction | Data / protocol |
|---|---|---|
| Reader on a phone | in | Touch input; pastes an `sfconn_v1_…` connection string |
| GitHub Pages | out | Static app shell, fonts, icons, service worker; HTTPS under `/markit/` |
| Stratofold instance | both | HTTPS JSON (`list`, `stat`) and bytes (`read`, `upload`); `Authorization: Bearer`; permissive CORS |
| Device storage | both | localStorage for connection/preferences; IndexedDB for cached documents and progress |
| Markdown files | both | UTF-8 text read over Stratofold; edited surgically and uploaded conditionally |

## Constraints
- **No server of its own** — GitHub Pages serves static files only; every operation is client-side. Source: ADR 0001.
- **One vdir per connection** — a Stratofold token is scoped to a single vdir; there is no cross-vdir call. Source: Stratofold ADR 0012.
- **Credential in the browser** — the token must persist on the device and is readable by same-origin JavaScript. Source: ADR 0003.
- **Editor role required to write** — viewer tokens are read-only; the server enforces this on every request.
- **Conditional writes only** — uploads carry the `If-Match` version from `stat`; conflicts stop the write.
- **Markdown is the highlight store** — `==text==` must survive outside MarkIt and be readable by Obsidian. Source: ADR 0002.
- **GitHub Pages base path** — assets and routes resolve under `/markit/`; deep links need an SPA fallback.
- **Phone-first layout** — 320–430 px is the primary range; no desktop-only affordance may gate a core flow.

## Building blocks

| Module | Responsibility | Depends on | Code / spec |
|---|---|---|---|
| App shell and routes | Boot, route between Connect, Library, Reader, Settings; error boundary; update prompt | PWA, storage | `src/main.tsx`, `src/App.tsx`, `src/app/AppRoutes.tsx` |
| Quality gates | Lint, typecheck, component tests, and credential-shaped build-output scan | App shell, scripts | `eslint.config.js`, `vitest.config.ts`, `scripts/check-secrets.mjs` |
| Delivery | 404 fallback, local Pages server, browser smoke, Pages workflow | App shell, PWA | `scripts/copy-404.mjs`, `scripts/serve-dist.mjs`, `tests/e2e/`, `.github/workflows/pages.yml` |
| Connection | Parse and verify a connection string, expose the configured client and role, disconnect | Stratofold gateway, storage | `src/features/connection/`; [module-connection](./module-connection.md) |
| Stratofold gateway | One configured client; error normalization; per-file write mutex | `@stratofold/client` | created in `src/features/connection/ConnectionProvider.tsx`; mutation wrapper planned in `src/lib/stratofold/` |
| Library | List a path, filter Markdown, folders-first sort, breadcrumbs, refresh, loading/error states | Gateway, storage | `src/features/library/`; [requirements](../requirements/library.md) |
| Reader | Load a document, render it, restore position, manage transient chrome and progress | Markdown engine, storage | `src/features/reader/`; [module-reader](./module-reader.md); [requirements](../requirements/reader.md) |
| Markdown engine | Parse GFM, preserve source offsets, render React elements, recognise `==…==` | `unified`, `remark` | `src/lib/markdown/`; [module-markdown](./module-markdown.md) |
| Highlights | Map selections to source offsets, apply/remove markers, run conditional writes, handle conflicts | Markdown engine, gateway | `src/features/highlights/selection.ts`, `write.ts`, `HighlightBar.tsx`, `RemoveHighlightBar.tsx`; [module-highlights](./module-highlights.md) |
| Local storage | Typed connection/preferences, reading positions, folder scroll, IndexedDB document/listing cache, eviction | Browser APIs | `src/lib/storage/connection.ts`, `progress.ts`, `libraryScroll.ts`, `documentCache.ts`, `listingCache.ts` |
| PWA layer | Manifest, icon set, app-shell precache, base-scoped service worker, SPA navigation fallback, update prompt; install entry planned | Workbox | `vite.config.ts` (VitePWA), `public/icons/`, `src/features/pwa/UpdatePrompt.tsx`, `InstallProvider.tsx`, `InstallSection.tsx`; [requirements](../requirements/pwa.md) |
| Design system | Tokens, typography, base CSS, controls, focus and motion rules | none | `src/styles/tokens.css`, `src/styles/fonts.css`, `src/styles/base.css`, `src/styles/controls.css`; `docs/design.md` |
| Preferences | Text size and line-height controls, device persistence, CSS variables | storage | `src/features/preferences/`, `src/lib/storage/preferences.ts` |

## Other concerns

- **Trust boundary.** The token and the Markdown content are the sensitive data. The token only goes to the origin embedded in the connection string. The app has no third-party runtime and no analytics. A restrictive CSP and `Referrer-Policy: no-referrer` apply.
- **Source-of-truth flow.** Reads: Stratofold → cache → render. Writes: source text → surgical splice → conditional upload → cache refresh. The cache is never the authority for a write.
- **Offline boundary.** The app shell and recently read documents are readable offline. Browsing uncached folders and every write require the network. Cached documents are labelled; the service worker never caches API responses.
- **Failure model.** Stratofold errors map to `unauthorized`, `forbidden`, `notfound`, `conflict`, `retryable`, `server`, and configuration errors. Each has a specific message and next action; no failure is a blank screen.
- **Reading performance.** Markdown parse and render happen per document. If a large document blocks the main thread for more than 100 ms, parsing moves to a worker; images are deferred in v1.
- **Accessibility.** Headings and landmarks support screen-reader navigation; body contrast is at least 4.5:1; text scales to 200%; motion respects `prefers-reduced-motion`.
- **Design constraint.** The reading view is the product. Chrome is transient, colour is reserved for highlights, and type follows `docs/design.md`.

## Decisions

| Date | Decision | Why | Alternatives | Status |
|---|---|---|---|---|
| 2026-12-13 | Static PWA on GitHub Pages, direct to Stratofold | No operator or secret store; data already lives in the user's vdir | Companion server, native app, hosting inside Stratofold | active — [ADR 0001](../../docs/decisions/0001-static-pwa.md) |
| 2026-12-13 | Highlights are `==text==` in the Markdown | Portable to Obsidian and every other Markdown tool; no sidecar or database | Sidecar JSON, annotations collection, `<mark>` HTML | active — [ADR 0002](../../docs/decisions/0002-highlights-in-markdown.md) |
| 2026-12-13 | Token stored on the device in localStorage | A static app must reconnect across launches | Session-only, IndexedDB, URL fragment, WebAuthn encryption | active — [ADR 0003](../../docs/decisions/0003-device-credential.md) |
| 2026-12-13 | Vite 6 + React 19 + TypeScript 5.9 | Small static bundle, strong typing at the API boundary; Vite 6 supports the current Node 22.9 | Svelte, vanilla TypeScript, framework-free, Vite 7/8 | active |
| 2026-12-13 | Credential scan matches prefix plus payload | The bundled client contains the bare prefix constants; only a token-shaped value is a leak | Prefix-only grep, no scan | active |
| 2026-12-13 | Self-host only Literata Latin and Latin-Ext faces | Four files cover the reading set without shipping Cyrillic/Greek subsets | Import all Fontsource subsets, use a font CDN | active |
| 2026-12-13 | Prompt service-worker registration; no runtime API cache | Silent swaps mix asset versions, and auth-scoped responses must never enter the HTTP cache | autoUpdate, runtime caching for Markdown | active |
| 2026-12-13 | Copy `index.html` to `404.html` for Pages deep links | GitHub Pages has no SPA rewrite; the copy keeps base-prefixed assets and boots the app | Hash routing, a custom 404 page | active |
| 2026-12-13 | Playwright uses the installed Chrome channel | Avoids a browser download and matches the local device browser | Bundled Chromium | active |
| 2026-12-13 | BrowserRouter with a `BASE_URL` basename and query paths | Deep links work on Pages; query encoding avoids reserved-character ambiguity | Hash routing, path segments | active |
| 2026-12-13 | Verify the token at connect, not on every launch | The connect flow is the security decision; a restored token is validated by its first data request | Background verification on launch | active |
| 2026-12-13 | Reading preferences are device-wide | Reading comfort is not vault-specific; one setting avoids per-document state | Per-vdir preferences | active |
