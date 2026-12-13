# Architecture

## Context

MarkIt is a static React SPA deployed to GitHub Pages. It has no backend. The
browser talks directly to the Stratofold instance named inside a connection
string, authenticated by a vdir-scoped bearer token.

```
┌──────────────────────────────┐
│ GitHub Pages                 │
│ mode777.github.io/markit/    │
│                              │
│  app shell + service worker  │
└──────────────┬───────────────┘
               │  HTTPS, Authorization: Bearer sf_v1_…
               │  list / stat / read / upload
               ▼
┌──────────────────────────────┐
│ Stratofold instance           │
│ (vdir-scoped API)             │
│          │ SFTP               │
│          ▼                    │
│ Markdown files on an SSH host │
└──────────────────────────────┘
```

There is no MarkIt data store. The Markdown file is the only durable record of a
highlight. Device storage holds credentials, preferences, reading positions, and
an optional read cache.

## Runtime pieces

| Piece | Responsibility |
| --- | --- |
| `features/connection` | Paste/parse/verify a connection string, persist the three parts, expose the client and role |
| `features/library` | List a path, filter Markdown, sort, breadcrumbs, refresh |
| `features/reader` | Fetch a document, render mdast, restore progress, manage reader chrome |
| `features/highlights` | Turn a DOM selection into source offsets, apply/remove markers, run the write protocol |
| `features/settings` | Connection status, theme, type settings |
| `lib/stratofold` | One configured `StratofoldClient`, error normalization, per-file write mutex |
| `lib/markdown` | remark parse pipeline, highlight syntax, source-offset rendering |
| `lib/storage` | Typed localStorage preferences and IndexedDB document cache |
| `lib/pwa` | Install prompt, update prompt, offline detection |

The `StratofoldClient` instance is created once per connection and shared through
React context. It is not re-created per screen. The connection state is:

```ts
type Connection = {
  baseUrl: string;   // absolute origin from the connection string
  vdirId: string;
  token: string;     // bearer secret; never leaves the Stratofold origin
  vdirName: string;  // last known, for display
  role: "viewer" | "editor";
};
```

## Local storage

| Key / store | Content | Lifetime |
| --- | --- | --- |
| `markit.connection.v1` (localStorage) | `{ baseUrl, vdirId, token, vdirName, role, savedAt }` | Until Disconnect |
| `markit.prefs.v1` (localStorage) | theme, text size, line height, typeface | Until cleared |
| `markit.progress.v1` (localStorage or IDB) | per-path scroll ratio and heading anchor | Bounded, LRU |
| `markit.docs` (IndexedDB) | `{ key, text, version, size, cachedAt, lastOpenedAt }` | Bounded by count/bytes, LRU |

Rules:

- The original `sfconn_v1_…` string is never stored. It is parsed into three
  fields; the input is cleared after connect.
- The token is a bearer secret at rest. The app ships no third-party scripts,
  sets a restrictive CSP, and tells the user the token lives on this device.
- Cache keys are `${vdirId}:${path}` so changing connections cannot mix content.
- Disconnect clears the connection, reading positions, and cached documents.

## Read path

1. Route resolves to a path within the vdir.
2. Ask IndexedDB for a cached copy; render it immediately if present, marked as
   cached when offline or while revalidating.
3. `stat(path)` and `read(path)` from Stratofold. `read` returns the raw
   `Response`; decode with `response.text()`.
4. Compare `version`. If newer than the cache, replace the cache entry and
   re-render at the preserved scroll position.
5. A network failure keeps the cached copy on screen with a quiet **Offline
   copy** indicator. No cached copy produces an actionable error state.

Listing is online-first: `list(path)` on open and on pull-to-refresh. The last
successful listing per folder may be cached for instant back-navigation, but it
must be labelled stale when shown offline.

## Inline images (post-v1, M5)

v1 renders a placeholder instead of an image. The planned path keeps the same
trust rule: the bearer token never appears in an image URL.

- Resolve relative Markdown image sources against the document path; reject
  remote URLs, absolute filesystem paths, and traversal outside the vdir.
- Mint `temporaryUrl(path)` lazily as an image approaches the viewport. It
  returns a session-free `/s/` link with a 24-hour expiry, so native `<img>`
  works without a header.
- Keep `{ url, expiresAt }` in memory only. Re-mint on expiry or an
  unauthorized response and retry once; never persist a minted URL past its
  lifetime.
- Render `<img>` with `alt`, `loading="lazy"`, `decoding="async"`, and a
  reserved aspect ratio where known.
- Show a quiet loading block and a neutral failure block, never a broken-image
  icon.
- Offline: show the placeholder with a one-line explanation. Image caching is
  out of the first image release.
- Remote images remain blocked by the renderer and CSP. There is no proxy.

## Markdown pipeline

The source must be mapped back to exact offsets so a highlight can be written
without touching any other byte.

```
source string
  → unified().use(remarkParse).use(remarkGfm)
  → mdast with position.start.offset / position.end.offset
  → custom highlight transform (==…== inside text nodes)
  → custom React renderer
  → DOM text runs wrapped in <span data-src-start="…" data-src-end="…">
```

Decisions:

- **Custom renderer over mdast, not HTML injection.** React elements are created
  from nodes, so no `dangerouslySetInnerHTML` and no HTML sanitizer dependency.
  Raw HTML in Markdown is not rendered in v1.
- **Offsets are UTF-16 indices** into the exact source string, matching
  JavaScript `String.prototype.slice` and remark's offsets.
- **Every text run carries its source range.** Inline formatting keeps semantic
  elements (`strong`, `em`, `a`, `code`); the leaves are annotated spans.
- **Highlight syntax is a transform, not a string replace.** A remark walk finds
  unescaped `==…==` in text nodes, skips code and inline code, emits a `mark`
  node, and keeps marker/content positions for removal.
- **No parse-and-restringify.** The rendered tree is derived from the source, but
  writes always edit the original string surgically.

### Selection → offsets

1. Read `window.getSelection()`; reject collapsed selections and selections
   outside the article.
2. Walk the selected text nodes. Each endpoint resolves to an annotated run; the
   offset within the run is translated through an alignment map that accounts
   for backslash escapes and character references, so the source range covers
   the same visible characters.
3. Trim surrounding whitespace from each block's range.
4. Split the selection at block boundaries (`p`, heading, list item, table cell,
   blockquote). A selection over several paragraphs or table cells becomes one
   range per block. If a range starts or ends inside bold, emphasis,
   strikethrough, or a link, split it at that construct's boundary as well, so a
   marker never lands inside Markdown syntax. Reject a selection that touches
   `code`, an image, or unannotated visible text such as a footnote reference.
5. **Verify** the whole plan when the reader commits: apply it to the source and
   reparse. The visible text must be byte-for-byte unchanged and every inserted
   marker pair must parse back as a highlight at exactly the planned offset. On
   failure, refuse the write rather than guess. Selection mapping itself reads
   existing spans from the rendered marks, so a long note is only parsed when a
   highlight is actually written. This is the guard against mapping bugs
   producing corrupt files.
6. Expand every range over any highlight it overlaps or touches, remove those
   marker pairs, and insert one `==` pair around the combined content. A
   selection inside an existing highlight is a no-op; a selection that extends
   one merges them.

The verify step is deliberately conservative. A refused highlight is a small
disappointment; a corrupted note is a data-loss incident.

## Highlight write protocol

Every mutation follows the same path, serialized per file:

```
acquire mutex(path)
  stat(path) ────────────────► version v
  read(path) ────────────────► text
  verify marker insertion/removal against text
  upload(path, nextText, { ifVersion: v })
  stat(path) ────────────────► new version (for cache)
release mutex
```

- The upload body is a `Blob` with `text/markdown; charset=utf-8`. Line endings
  and all unrelated bytes are preserved because `nextText` is a string splice.
- A write may contain several block ranges and may remove existing marker pairs
  when highlights merge. Groups are rewritten in source order in one pass, so no
  recorded offset is shifted by an earlier edit.
- `ifVersion` makes the write conditional. If the file changed since `stat`, the
  server rejects with `kind === "conflict"`. MarkIt then stops, refreshes the
  document, and tells the user it changed elsewhere. It never force-writes.
- `upload` does not return the new version, so a follow-up `stat` updates the
  local cache. If that stat fails, mark the cache stale rather than guessing.
- The mutex prevents two quick highlights from racing each other. The UI shows a
  single “Saving…” state and disables a second mutation for that file.
- Error mapping:
  - `unauthorized` → token expired/revoked; offer Reconnect.
  - `forbidden` → viewer token; highlight action should not have been offered.
  - `conflict` → “This note changed on the server. Reload to see the latest.”
  - `retryable` / `server` → keep the document and selection, offer Retry.
  - `notfound` → the file moved/deleted; return to the folder.

Removing a highlight uses the same protocol: `stat` → `read` → delete the two
marker pairs by their recorded offsets (descending) → conditional upload.

## Routing

| Route | Screen |
| --- | --- |
| `/` | Library root |
| `/browse?path=…` | Folder |
| `/read?path=…` | Reader |
| `/settings` | Settings |
| `/connect` | Connect / reconnect |

Paths travel as encoded query values, not URL segments: filenames may contain
`#`, `?`, `%`, or slashes, and query encoding keeps them unambiguous. No route
ever contains a token.

Unknown or inaccessible paths render the library with a short explanation, not
a blank route.

## PWA and offline

- `vite-plugin-pwa` with Workbox precaches the app shell, fonts, and icons.
- Navigation requests use an SPA fallback scoped to the Pages base path.
- Updates are **prompted**, never silent: a new deploy activates on next launch
  or when the user accepts. This avoids mixing old JS with new cached assets.
- Document cache is separate from the service-worker precache: Markdown is
  fetched by the client, so the service worker must not cache API responses
  (authorization headers make shared HTTP caching wrong).
- Offline behavior: browse cached listings, open cached documents, no writes.
  The app shows a persistent thin “Offline” status only when relevant.
- Install: manifest with maskable icons, standalone display, theme colour,
  `start_url` under `/markit/`. iOS meta tags for the status bar and title.

## GitHub Pages deployment

- Vite `base: "/markit/"`; all asset and route construction uses
  `import.meta.env.BASE_URL`.
- Build copies `dist/index.html` to `dist/404.html` so deep links and refreshes
  boot the SPA. The 404 document must reference assets with the `/markit/` base.
- Deploy with the official `actions/configure-pages`, `upload-pages-artifact`,
  and `deploy-pages` actions. Pages source is GitHub Actions.
- CI gates: typecheck, unit tests, production build, secret scan for `sfconn_v1_`
  and `sf_v1_` in `dist/`, and a Playwright smoke test against the built app.

## Security

- **Credential isolation.** Only `@stratofold/client` sees the token. No URL,
  `src`, log, error report, or analytics payload includes it.
- **Origin discipline.** Requests go only to `baseUrl` embedded in the
  connection string. There is no proxy and no rewrite service.
- **No remote code.** Fonts, icons, scripts, and styles are bundled. No CDN.
- **CSP** (meta tag): `default-src 'self'`; `script-src 'self'`;
  `connect-src https: http:` (the Stratofold origin is user-supplied);
  `img-src 'self' data: blob: https: http:`; `object-src 'none'`;
  `base-uri 'self'`; `form-action 'none'`. Inline styles remain allowed for
  React style props; do not add inline scripts.
- **No raw HTML.** The Markdown renderer never injects HTML. Links are validated
  to `http(s)` and opened with `noopener noreferrer`; `javascript:` and `data:`
  links are dropped.
- **Referrer policy** `no-referrer`.
- **Token at rest** is readable by same-origin JavaScript. That is the accepted
  cost of a static app; it is mitigated by no third-party code and disclosed on
  the connect screen.

## Error handling

Normalize Stratofold failures into a small app-level union:

| Stratofold error | User-facing state |
| --- | --- |
| `unauthorized` | “Your access token has expired or was revoked.” → Reconnect |
| `forbidden` | “This token can read but not change files.” |
| `notfound` | “That note is no longer there.” → Folder |
| `conflict` | “This note changed on the server.” → Reload |
| `retryable` / `server` | “Stratofold isn't responding.” → Retry |
| `ConfigurationError` | “That connection string isn't valid.” → Paste another |
| no cached document + offline | “Not downloaded yet. Connect to read this note.” |

## Test strategy

- **Unit** — connection state transitions; source-offset extraction; highlight
  insertion/removal on LF, CRLF, emoji, escaped markers, inline code, and
  multi-byte text; conflict/error mapping; cache eviction.
- **Component** — reader renders GFM without raw HTML; selection actions appear
  only for editors; long code blocks scroll instead of breaking layout.
- **E2E (Playwright, 390×844)** — connect with a fixture instance, browse, open,
  highlight, assert the upload request carries `If-Match` and the expected body,
  simulate a conflict, reload a deep link, boot the shell offline.
- **Manual** — one real iOS Safari session per milestone; selection behaviour
  differs enough to warrant it.

## Dependencies to keep small

Runtime: `react`, `react-dom`, `react-router`, `@stratofold/client`, `unified`,
`remark-parse`, `remark-gfm`, `idb`. Build/dev: `vite`, `typescript`,
`vite-plugin-pwa`, `vitest`, `@testing-library/react`, `playwright`, `eslint`.

Anything else needs a stated reason and a bundle-size delta.

## Risks

| Risk | Mitigation |
| --- | --- |
| Selection-to-source mapping corrupts a file | Verify the exact slice before writing; refuse on mismatch; conditional writes; unit corpus |
| iOS selection APIs behave differently | Test on device each milestone; conservative rejection |
| Stale service worker serves mixed assets | Prompted updates; skipWaiting only on user action |
| Token leaks via third-party code | No third-party runtime, CSP, secret scan in CI |
| Temporary image links expire during a long read | M5: re-mint on expiry or an unauthorized response; keep links in memory only |
| Large Markdown stalls the phone | Parse off the main thread if profiling shows >100 ms; cap render size with a “large note” state |
| Stratofold client contract drifts | Pin a version; contract test against a fixture; follow upstream ADRs |
| Offline cache serves content the user believes is current | Label cached documents; revalidate when online |
