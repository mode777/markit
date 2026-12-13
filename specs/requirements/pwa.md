# Feature: PWA and delivery
Make MarkIt installable, resilient on a phone, and deployable to GitHub Pages without leaking credentials.

## Requirements

- `PWA-INSTALL` — Be installable.
  MarkIt shall provide a web app manifest with a name, short name, start URL under the deployed base path, standalone display, theme colour, and at least 192 px and 512 px icons, including a maskable icon.
  Rationale: The app is meant to live on a phone home screen, not in a browser tab.
  Fit: The browser reports the app as installable and the installed app opens standalone at the library.

- `PWA-MANIFEST` — Declare a base-scoped manifest.
  Parent: `PWA-INSTALL`.
  MarkIt shall serve a manifest with the name `MarkIt`, short name, start URL and scope under `/markit/`, standalone display, theme and background colours, and a stable id.
  Rationale: A stable identity keeps the installed app and its storage consistent across deploys.
  Fit: `dist/manifest.webmanifest` parses and contains all required values.

- `PWA-ICONS` — Serve installable icons from the app origin.
  Parent: `PWA-INSTALL`.
  MarkIt shall serve 192 px and 512 px icons, a maskable 512 px icon, an SVG favicon, and a 180 px Apple touch icon.
  Rationale: Launchers and iOS use different icon shapes and sizes.
  Fit: All five files exist under `/markit/icons/`, return 200, and the manifest references the PNG and maskable icons.

- `PWA-SERVICE-WORKER` — Register a base-scoped service worker.
  Parent: `PWA-SHELL`.
  When the production app loads, MarkIt shall register a service worker with scope `/markit/` that precaches the shell, CSS, fonts, and icons.
  Rationale: Installability requires a worker, and the Pages base path makes scope easy to get wrong.
  Fit: `dist/sw.js` exists, the production page registers it, and the precache list contains a woff2.

- `PWA-SW-NO-API` — Keep API traffic out of the service-worker route table.
  Parent: `PWA-NO-API-CACHE`.
  The service worker shall not add a runtime route for Stratofold API or file responses.
  Rationale: Authorization-scoped responses must not be replayed across sessions or after revocation.
  Fit: The generated Workbox configuration contains no `api/sf` or `files/` runtime route.

- `PWA-SHELL` — Boot offline.
  MarkIt shall precache the application shell, styles, fonts, and icons so that a cold launch without a network reaches a usable screen with an offline explanation.
  Rationale: An installed reader that shows a browser error when offline is not a reader.
  Fit: Reloading the installed app with the network disabled shows the app shell, not a network error page.

- `PWA-UPDATE` — Prompt for updates.
  When a new service-worker version is available, MarkIt shall tell the reader and activate it only on acceptance or the next launch, rather than silently mixing old and new assets.
  Rationale: A silently swapped bundle can pair old JavaScript with new cached assets and produce unexplainable failures.
  Fit: A simulated new deploy produces a visible update notice; the old version remains functional until the reader accepts.

- `PWA-DEEPLINK` — Deep links survive a refresh.
  MarkIt shall serve every client route from the deployed base path so that refreshing or opening `/markit/read?path=…` directly boots the app and opens the requested view.
  Rationale: A home-screen shortcut or shared internal link must not 404.
  Fit: A hard refresh on a reader route renders the reader (or its error state), not GitHub Pages’ 404 page.

- `PWA-CACHE` — Cache recent documents within a bound.
  MarkIt shall store recently opened Markdown in IndexedDB, keyed by vdir and path, with a size or count cap and least-recently-used eviction.
  Rationale: Offline reading is useful only if storage cannot grow without limit.
  Fit: Opening more documents than the cap evicts the least recently used; the total stays under the configured bound.

- `PWA-OFFLINE-DOC` — Read cached notes offline.
  While offline, MarkIt shall open a cached document with a visible cached label.
  Rationale: The reader needs to know whether they are looking at the server’s current copy.
  Fit: Cached content is readable and labelled.

- `PWA-CACHED-LISTING` — Never present a cached listing as current.
  While offline, MarkIt shall label any cached folder listing as cached.
  Rationale: A stale listing otherwise looks like the server’s current state.
  Fit: Every offline listing carries the cached indicator.

- `PWA-SECRETS` — Ship no credentials.
  MarkIt shall build and deploy without any connection string or token in the bundle, source maps, service-worker cache manifest, or generated HTML.
  Rationale: GitHub Pages is public; a committed or generated secret is a permanent leak.
  Fit: The deploy gate scans the build output for credential-shaped `sfconn_v1_` and `sf_v1_` values (prefix plus a plausible payload) and fails on a match; a bare parser prefix is not a credential.

- `PWA-NO-API-CACHE` — Do not cache authenticated API traffic in the service worker.
  MarkIt shall not route Stratofold API responses through the service-worker HTTP cache; document persistence belongs to the explicit IndexedDB cache.
  Rationale: Authorization-scoped responses must not be replayed to another session or after revocation.
  Fit: The service-worker runtime rules contain no API route; only app-shell assets are precached.
