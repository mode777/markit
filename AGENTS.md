# AGENTS.md — MarkIt

MarkIt is a phone-first PWA for reading Markdown in a Stratofold virtual
directory and storing highlights as Obsidian-compatible `==…==` markers in the
source file. It is a **static frontend**: no backend, no database, no account
system, hosted on GitHub Pages.

## Read first

1. [`docs/product.md`](./docs/product.md) — scope and non-goals.
2. [`docs/architecture.md`](./docs/architecture.md) — data flow and the
   highlight write protocol.
3. [`docs/design.md`](./docs/design.md) — the reading experience is the
   product; follow it before inventing UI.
4. [`docs/plan.md`](./docs/plan.md) — what is built, in what order.

When product behaviour changes, update the relevant doc in the same change.
Design decisions that are expensive to reverse get an ADR in `docs/decisions/`.

## Nanospec docs

Read project, tech stack and memory first; read other specs only when relevant.
Baseline specs are updated only through `nsx-init`, `nsx-explore` and `nsx-sync`;
`nsx-retro` may update `memory.md` only.

- [Project](specs/project.md)
- [Tech stack](specs/tech-stack.md)
- [Memory](specs/memory.md)
- [Requirements](specs/requirements/)
- [System architecture](specs/architecture/system.md)
- [Module architecture](specs/architecture/)
- [Active changes](changes/)
- [Archived changes](changes/archive/)

## Status

M1 (connection, library, reader, reading position, and type preferences) and M2
(highlights, removal, conflicts) are deployed at
<https://mode777.github.io/markit/> and verified against a real Stratofold vdir.
M3 (updates, install entry, document/listing caches, offline restart) is
implemented and locally verified; the deployed-device update/install check is
pending. A push to `main` runs the workflow and deploys.

## Stack (settled)

| Concern | Choice |
| --- | --- |
| Build | Vite + TypeScript (strict) |
| UI | React 19, function components, no component library |
| Routing | React Router, `BrowserRouter`, GitHub Pages 404 fallback |
| Styling | Plain CSS with custom properties and feature-scoped CSS files; no Tailwind |
| Data | [`@stratofold/client`](https://www.npmjs.com/package/@stratofold/client) |
| Markdown | `unified` / `remark-parse` / `remark-gfm` and a custom mdast renderer that preserves source offsets |
| PWA | `vite-plugin-pwa` (Workbox), installable, app-shell precache |
| Local state | React context for the connection; small typed stores for preferences and reading progress |
| Offline documents | IndexedDB (via `idb`) |
| Tests | Vitest + Testing Library for units, Playwright for the phone-viewport smoke path |

Keep the runtime dependency count small and auditable. Do not add a UI kit, a
CSS framework, a state-management library, or an analytics SDK without an ADR.

## Planned layout

```
src/
  app/            # shell, routes, navigation, error boundaries
  features/
    connection/   # connect, verify, disconnect, device storage
    library/      # folder browsing, sorting, file metadata
    reader/       # document loading, markdown rendering, chrome
    highlights/   # selection → source offsets → write protocol
    settings/     # theme, type scale, connection management
  lib/
    stratofold/   # client wrapper, error mapping, single-flight writes
    markdown/     # parse, source map, highlight plugin
    storage/      # connection, preferences, IndexedDB cache
    pwa/          # install prompt, update handling
  styles/         # tokens, typography, base
tests/
  e2e/
docs/
```

Feature code stays inside its feature folder. Cross-feature mechanics live in
`lib/`. No barrel files that hide coupling.

## Commands

```sh
npm run dev          # Vite dev server at /markit/
npm run build        # typecheck + production build + 404 copy
npm run preview      # preview the production build
npm run test         # unit tests
npm run test:pages   # base-path and deep-link smoke against dist/
npm run test:e2e     # Playwright phone smoke using local Chrome
npm run typecheck    # tsc -b
npm run lint         # ESLint
npm run check:secrets
npm run verify       # lint, typecheck, tests, build, scan, Pages smoke
```

A production build must never contain a connection string or token. The scan
matches credential-shaped values (prefix plus payload); bare parser prefixes
such as `sf_v1_` are expected in the bundled client.

## Non-negotiable invariants

1. **Never log, persist, or transmit the connection string.** Parse it once,
   keep `{ baseUrl, vdir, token }` in device storage, and send the token only to
   the embedded origin through `@stratofold/client`.
2. **Never put the token in a URL, query, fragment, or `src`.** Media, if ever
   added, uses `temporaryUrl`. File routes may carry paths, never credentials.
3. **Never reserialize Markdown.** Read the source as text and make surgical
   insertions/deletions at source offsets. Preserve line endings, trailing
   spaces, and every byte outside the highlight markers.
4. **Every write is conditional.** `stat` → check `version` → `upload` with
   `ifVersion`. On `kind === "conflict"`, stop, refresh, and ask; never
   overwrite. Serialize writes per file.
5. **Highlights are `==text==` in the file,** not `<mark>` or a sidecar. The
   file remains valid in Obsidian and any other Markdown tool.
6. **Viewer tokens read; editor tokens write.** If the role is not `editor`,
   selection may copy but must not offer Highlight.
7. **Phone first.** Design and test at 390×844 and 320×568. Every primary
   target is at least 44×44 CSS px. No hover-only affordances.
8. **No third-party network calls.** No fonts, scripts, images, or analytics
   from a CDN. Everything is bundled and served from the Pages origin.
9. **The app works without a connection.** Library and reader fail with
   actionable states, never a blank screen. The app shell must boot offline.
10. **Respect the reader.** Chrome is transient; text is permanent. No modals
    over the page unless the user asked for one.

## Stratofold integration facts

- A connection string is `sfconn_v1_…`: base64url JSON `{ v, url, vdir, token }`.
  It is an opaque bearer secret. `parseConnectionString()` and
  `StratofoldClient.fromConnectionString()` parse it locally.
- The client uses header-only auth (`Authorization: Bearer …`). The deployed
  Stratofold instance allows cross-origin requests from any origin and permits
  the `Authorization` header. No cookies are involved.
- Read path: `list(path)`, `stat(path)`, `read(path)`. `read` returns the raw
  `Response`; decode as UTF-8 text for Markdown.
- Write path: `upload(path, body, { ifVersion })`. A stale version rejects with
  `StratofoldError` where `kind === "conflict"` and may carry the current
  `version`.
- `version` from `list`/`stat` is the same validator as the file server's ETag.
  Treat it as opaque.
- Tokens are scoped to exactly one vdir. There is no cross-vdir browsing.

Reference: the Stratofold repository's `client/README.md` and ADRs 0012
(vdir access tokens), 0015 (content versioning), and 0016 (connection strings).

## GitHub Pages constraints

- The site is served from `https://mode777.github.io/markit/`, so the Vite
  `base` is `/markit/`. Read `import.meta.env.BASE_URL`; never hard-code `/`.
- Deep links need `404.html` as a copy of `index.html`, or routing must tolerate
  a server 404. Verify a refresh on `/markit/read/…` before shipping.
- Service-worker scope is `/markit/`; new deploys must prompt for an update
  rather than silently mixing old and new assets.

## Working agreement

- Small, reviewable changes; one concern per commit.
- Write the test at the seam you are changing: source-offset math, conditional
  write handling, and Markdown rendering get unit tests; the happy path gets a
  Playwright test on a phone viewport.
- Check the bundle size after adding a dependency and state the delta.
- Accessibility is part of done: focus order, labels, contrast, reduced motion,
  text scaling.
- If something contradicts these docs, stop and reconcile the docs first.

## Definition of done

- `npm run typecheck` and `npm run test` pass.
- The production build boots at a `/markit/` base path.
- The flow has been exercised at 390×844 with touch, not only in a desktop
  browser.
- No secret strings in `dist/`; no token or connection string in a URL or log.
- User-facing copy is plain, short, and free of implementation jargon.
