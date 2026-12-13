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
| App shell and routes | Boot, route between Connect, Library, Reader, Settings; error boundary; update prompt | PWA, storage | planned `src/app/` |
| Connection | Parse and verify a connection string, expose the configured client and role, disconnect | Stratofold gateway, storage | planned `src/features/connection/`; [module-connection](./module-connection.md) |
| Stratofold gateway | One configured client; error normalization; per-file write mutex | `@stratofold/client` | planned `src/lib/stratofold/` |
| Library | List a path, filter Markdown, folders-first sort, breadcrumbs, refresh, stale/offline states | Gateway, storage | planned `src/features/library/`; [requirements](../requirements/library.md) |
| Reader | Load a document, render it, restore position, manage transient chrome and progress | Markdown engine, storage | planned `src/features/reader/`; [requirements](../requirements/reader.md) |
| Markdown engine | Parse GFM, preserve source offsets, render React elements, recognise `==…==` | `unified`, `remark` | planned `src/lib/markdown/`; [module-markdown](./module-markdown.md) |
| Highlights | Map selections to source offsets, apply/remove markers, run conditional writes, handle conflicts | Markdown engine, gateway | planned `src/features/highlights/`; [module-highlights](./module-highlights.md) |
| Local storage | Typed connection/preferences, IndexedDB document cache, reading positions, eviction | Browser APIs | planned `src/lib/storage/` |
| PWA layer | Manifest, app-shell precache, SPA navigation fallback, update prompt, install entry | Workbox | planned `src/lib/pwa/`; [requirements](../requirements/pwa.md) |
| Design system | Tokens, typography, base CSS, focus and motion rules | none | planned `src/styles/`; `docs/design.md` |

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
| 2026-12-13 | Vite + React + TypeScript | Small static bundle, strong typing at the API boundary, broad familiarity | Svelte, vanilla TypeScript, framework-free | active |
