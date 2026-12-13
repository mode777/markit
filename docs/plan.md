# Plan

Deliver the reading loop before the annotation loop, and the annotation loop
before the offline layer. Each milestone ends with something usable on a phone.

## M0 — Foundations

- [x] Create the GitHub repository and link the Pages URL.
- [x] Settle product, architecture, design, and the working agreement.
- [x] Scaffold Vite + React + TypeScript with strict settings, `"license":
      "MIT"`, and a `/markit/` base path.
- [x] Add linting, unit-test runner, and the production build gate.
- [x] Add `vite-plugin-pwa`, manifest, placeholder icons, and the Pages workflow
      (build → verify → artifact → deploy).
- [x] Add the 404 fallback for deep links.
- [x] Add design tokens, type scale, and the self-hosted reading font.
- [x] Add a credential-shaped bundle scan and the `verify` gate.
- [x] Push to `main` and confirm the live Pages URL and a green workflow run.

**Exit:** `npm run build` produces a deployable app; deep links boot through the
local Pages smoke; the workflow is gated; <https://mode777.github.io/markit/> is
live and the deploy run is green.

## M1 — Connect, browse, read

- [x] Connection screen: paste, local parse, `tokenInfo()` verification, role
      display, explicit “stored on this device” note.
- [x] Persist `{ baseUrl, vdirId, token, vdirName, role }`; restore on launch;
      disconnect clears it.
- [x] Library: `list()`, Markdown-only filter, folders-first alphabetical sort,
      breadcrumbs, pull-to-refresh, empty/error states.
- [x] Reader route with path encoding and back navigation.
- [x] Markdown pipeline: remark + GFM + custom React renderer, annotated source
      offsets, safe links, no raw HTML.
- [x] Reading typography and paper/night tokens; text size and line height
      settings.
- [x] Reading position per file, restored on return.

**Exit:** on a phone, connect with a real editor token, navigate three levels of
folders, open a GFM note (headings, lists, quote, code, table), read it
comfortably, leave, and return to the same position. A viewer token hides writing
affordances. No console errors, no layout overflow at 320 px.

**Status:** deployed and verified against a real Stratofold vdir, including the
editor-token reading round trip.

## M2 — Highlights

- [x] `==…==` transform: render, escape handling, skip code, marker positions.
- [x] Selection → source offsets with block-boundary checks and exact-slice
      verification.
- [x] Selection action bar; disabled state for viewer tokens (multi-block
      refusals were superseded by M2.1 splitting).
- [x] Write protocol: per-file mutex, `stat` → `read` → splice → `upload`
      with `ifVersion`, cache refresh.
- [x] Conflict handling: stop, refresh, explain. No force write.
- [x] Tap-to-remove highlight using marker offsets.
- [x] Unit corpus: LF/CRLF, emoji, accented text, escaped markers, inline code,
      existing highlights, files with no trailing newline.

**Exit:** highlight and unhighlight round-trip through a real Stratofold vdir;
the file diff contains only the four marker characters; a simulated concurrent
edit produces a conflict message and no write; the source is byte-identical
outside the markers.

**Status:** deployed and owner-verified on a real editor token; persistence,
conflict, removal, and viewer behavior are covered by automated tests.

### M2.1 — Robust selections

- [x] Split multi-block selections into one highlight per paragraph, heading,
  list item, and table cell.
- [x] Split a range that starts or ends inside bold, emphasis, strikethrough, or
  a link at that construct's boundary instead of refusing it.
- [x] Merge overlapping, touching, and nested highlights into one mark.
- [x] Treat an already-highlighted selection as a no-op with an explanation.
- [x] Clear a stale selection error when the reader changes the selection.
- [x] Align escaped and entity text back to exact source offsets.
- [x] Re-parse the planned result before upload: visible text unchanged and every
  marker pair parses at the planned offset.
- [x] Corpus tests for multi-paragraph, table, list, inline-formatting boundary,
  hard/soft break, escape, entity, CRLF, overlap, and adjacency cases.

## M3 — Installable and offline

- [x] Manifest (standalone, theme colour, maskable icons, `start_url` under the
      base path) and iOS meta tags.
- [x] Service worker: app-shell precache, SPA navigation fallback scoped to
      `/markit/`, prompted updates.
- [x] IndexedDB document cache with size/count cap and LRU eviction.
- [x] Offline states: cached document opens with a quiet label; uncached document
      explains; writes are unavailable.
- [x] Install prompt in Settings, not an interstitial.
- [x] Offline E2E: load, go offline, relaunch the installed app, read a cached
      note.

**Exit:** Lighthouse installable PWA passes; a cached note opens offline after a
full app restart; a new deploy prompts instead of silently swapping assets.

**Status:** automated offline E2E, install/update component coverage, and
Lighthouse installability (PWA score 1, installable-manifest 1) pass. The
installed-device update/offline check is pending the M3 deployment.

## M4 — Polish

- [ ] Full theme system and system-theme following.
- [ ] Typeface choice (serif/sans) and complete type settings.
- [ ] Reader chrome motion, progress hairline, reduced-motion handling.
- [ ] VoiceOver pass; focus order; contrast audit; 200% text scaling.
- [ ] Error-state audit for every Stratofold failure kind.
- [ ] Large-document profiling; move parsing off the main thread if needed.
- [ ] Lighthouse performance ≥ 90 on mobile; accessibility ≥ 95.

**Exit:** the app feels finished on an iPhone and a mid-range Android device,
with no known data-loss or accessibility blockers.

## M5 — Inline images (post-v1)

Images that live beside the note in the same vdir, resolved to short-lived
links so the bearer token never enters a URL.

- [ ] Record an ADR for link lifetime, in-memory caching, and offline behaviour
      before implementation.
- [ ] Resolve Markdown image sources relative to the document; reject remote
      URLs, absolute filesystem paths, and paths that escape the vdir.
- [ ] Mint a `temporaryUrl` per image lazily, only as it approaches the
      viewport; cap concurrent mints.
- [ ] Render `<img>` with `alt`, `loading="lazy"`, `decoding="async"`, and an
      aspect ratio where the file declares one, to avoid layout shift.
- [ ] Keep `{ url, expiresAt }` in memory per image; re-mint on expiry or an
      unauthorized response and retry once. Never persist a minted URL beyond
      its lifetime.
- [ ] Show a quiet loading block and a neutral failure block; never a broken
      image icon.
- [ ] Tap an image for a full-screen viewer with pinch zoom; closing returns to
      the same scroll position.
- [ ] Keep remote images disabled; the renderer and CSP both reject them.
- [ ] Offline: show the image placeholder with a one-line explanation. Offline
      image caching is out of the first image release.
- [ ] Preserve alt text; decorative images use empty alt; the viewer traps
      focus and restores it on close.
- [ ] Tests: relative path resolution, path-escape rejection, expiry and
      re-mint, concurrent mints, failure fallback, and no token in any image URL.

**Exit:** a note with local PNG, JPEG, WebP, and SVG images reads naturally on a
phone; every image request carries a `/s/` link rather than the bearer token;
an expired link is re-minted without a visible reload; no image path can escape
the vdir.

**Out of scope:** remote images, video/audio embeds, image upload, caption
editing, and offline image cache.

## After v1

Search, table of contents, bookmarks, multiple connections, highlight colours,
and an offline highlight queue. Each needs its own ADR: all of them add state
that the file-native model deliberately avoids.

## Risks to retire early

| Risk | Retire in | How |
| --- | --- | --- |
| Source-offset mapping is unreliable across Markdown constructs | M1 spike, hardened in M2.1 | Corpus test + re-parse verification; build the renderer before the highlight UI |
| iOS selection endpoints are not where Safari says | M2 | On-device test with the corpus notes |
| GitHub Pages deep links 404 | M0 | 404.html fallback and a refresh test |
| Service worker strands users on an old bundle | M3 | Prompted update, no silent `skipWaiting` |
| Temporary image links expire during a long read | M5 | Re-mint on expiry or an unauthorized response; test a forced expiry |
| Token storage is unacceptable to the user | M1 review | Disclose clearly; revisit a device passphrase if needed |
| The reading view feels like a web page | M1 design review | Compare side by side with a Kindle/iBooks page at 390 px |

## Definition of done for every milestone

- Typecheck, unit tests, and the production build pass.
- The flow is exercised at 390×844 with touch and at 320×568 for overflow.
- No token or connection string in URLs, logs, source, or the built bundle.
- Docs and copy are updated with the behaviour.
- A short demo path is written in the PR description: what to tap, what to see.
