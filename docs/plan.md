# Plan

Deliver the reading loop before the annotation loop, and the annotation loop
before the offline layer. Each milestone ends with something usable on a phone.

## M0 — Foundations

- [x] Create the GitHub repository and link the Pages URL.
- [x] Settle product, architecture, design, and the working agreement.
- [ ] Scaffold Vite + React + TypeScript with strict settings and a `/markit/`
      base path.
- [ ] Add linting, formatting, unit-test runner, and the production build gate.
- [ ] Add `vite-plugin-pwa`, manifest, placeholder icons, and the Pages workflow
      (build → secret scan → artifact → deploy).
- [ ] Add the 404 fallback for deep links.
- [ ] Add design tokens, type scale, and the self-hosted reading font.
- [ ] Add a bundle-scan test for `sfconn_v1_` / `sf_v1_`.

**Exit:** `npm run build` produces a deployable app at
`https://mode777.github.io/markit/`; refreshing a nested route works; CI is green;
the deployed bundle contains no credential-shaped strings.

## M1 — Connect, browse, read

- [ ] Connection screen: paste, local parse, `tokenInfo()` verification, role
      display, explicit “stored on this device” note.
- [ ] Persist `{ baseUrl, vdirId, token, vdirName, role }`; restore on launch;
      disconnect clears it.
- [ ] Library: `list()`, Markdown-only filter, folders-first alphabetical sort,
      breadcrumbs, pull-to-refresh, empty/error states.
- [ ] Reader route with path encoding and back navigation.
- [ ] Markdown pipeline: remark + GFM + custom React renderer, annotated source
      offsets, safe links, no raw HTML.
- [ ] Reading typography and paper/night tokens; text size and line height
      settings.
- [ ] Reading position per file, restored on return.

**Exit:** on a phone, connect with a real editor token, navigate three levels of
folders, open a GFM note (headings, lists, quote, code, table), read it
comfortably, leave, and return to the same position. A viewer token hides writing
affordances. No console errors, no layout overflow at 320 px.

## M2 — Highlights

- [ ] `==…==` transform: render, escape handling, skip code, marker positions.
- [ ] Selection → source offsets with block-boundary checks and exact-slice
      verification.
- [ ] Selection action bar; disabled state for viewer tokens and multi-block
      selections.
- [ ] Write protocol: per-file mutex, `stat` → `read` → splice → `upload`
      with `ifVersion`, cache refresh.
- [ ] Conflict handling: stop, refresh, explain. No force write.
- [ ] Tap-to-remove highlight using marker offsets.
- [ ] Unit corpus: LF/CRLF, emoji, accented text, escaped markers, inline code,
      existing highlights, files with no trailing newline.

**Exit:** highlight and unhighlight round-trip through a real Stratofold vdir;
the file diff contains only the four marker characters; a simulated concurrent
edit produces a conflict message and no write; the source is byte-identical
outside the markers.

## M3 — Installable and offline

- [ ] Manifest (standalone, theme colour, maskable icons, `start_url` under the
      base path) and iOS meta tags.
- [ ] Service worker: app-shell precache, SPA navigation fallback scoped to
      `/markit/`, prompted updates.
- [ ] IndexedDB document cache with size/count cap and LRU eviction.
- [ ] Offline states: cached document opens with a quiet label; uncached document
      explains; writes are unavailable.
- [ ] Install prompt in Settings, not an interstitial.
- [ ] Offline E2E: load, go offline, relaunch the installed app, read a cached
      note.

**Exit:** Lighthouse installable PWA passes; a cached note opens offline after a
full app restart; a new deploy prompts instead of silently swapping assets.

## M4 — Polish

- [ ] Full theme system and system-theme following.
- [ ] Typeface choice (serif/sans) and complete type settings.
- [ ] Reader chrome motion, progress hairline, reduced-motion handling.
- [ ] VoiceOver pass; focus order; contrast audit; 200% text scaling.
- [ ] Error-state audit for every Stratofold failure kind.
- [ ] Large-document profiling; move parsing off the main thread if needed.
- [ ] Image support via `temporaryUrl` if it stays simple and fast.
- [ ] Lighthouse performance ≥ 90 on mobile; accessibility ≥ 95.

**Exit:** the app feels finished on an iPhone and a mid-range Android device,
with no known data-loss or accessibility blockers.

## After v1

Search, table of contents, bookmarks, multiple connections, highlight colours,
and an offline highlight queue. Each needs its own ADR: all of them add state
that the file-native model deliberately avoids.

## Risks to retire early

| Risk | Retire in | How |
| --- | --- | --- |
| Source-offset mapping is unreliable across Markdown constructs | M1 spike, proven in M2 | Corpus test + exact-slice verification; build the renderer before the highlight UI |
| iOS selection endpoints are not where Safari says | M2 | On-device test with the corpus notes |
| GitHub Pages deep links 404 | M0 | 404.html fallback and a refresh test |
| Service worker strands users on an old bundle | M3 | Prompted update, no silent `skipWaiting` |
| Token storage is unacceptable to the user | M1 review | Disclose clearly; revisit a device passphrase if needed |
| The reading view feels like a web page | M1 design review | Compare side by side with a Kindle/iBooks page at 390 px |

## Definition of done for every milestone

- Typecheck, unit tests, and the production build pass.
- The flow is exercised at 390×844 with touch and at 320×568 for overflow.
- No token or connection string in URLs, logs, source, or the built bundle.
- Docs and copy are updated with the behaviour.
- A short demo path is written in the PR description: what to tap, what to see.
