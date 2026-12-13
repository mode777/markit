# Feature: PWA and delivery
Make MarkIt installable, resilient on a phone, and deployable to GitHub Pages without leaking credentials.

## Requirements

- `PWA-INSTALL` — Be installable.
  MarkIt shall provide a web app manifest with a name, short name, start URL under the deployed base path, standalone display, theme colour, and at least 192 px and 512 px icons, including a maskable icon.
  Rationale: The app is meant to live on a phone home screen, not in a browser tab.
  Fit: The browser reports the app as installable and the installed app opens standalone at the library.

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
  Fit: The deploy gate scans the build output for `sfconn_v1_` and `sf_v1_` and fails on a match.

- `PWA-NO-API-CACHE` — Do not cache authenticated API traffic in the service worker.
  MarkIt shall not route Stratofold API responses through the service-worker HTTP cache; document persistence belongs to the explicit IndexedDB cache.
  Rationale: Authorization-scoped responses must not be replayed to another session or after revocation.
  Fit: The service-worker runtime rules contain no API route; only app-shell assets are precached.
