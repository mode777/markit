# Multi-stage change: M3 offline
Status: doing
Created: 2026-12-13

## 1. Proposal

MarkIt is installable in principle but still behaves like an online page: updates
are registered without a prompt, there is no install entry, and no document or
listing survives a network drop. M3 completes the PWA promise—prompted updates,
a deliberate install path, a bounded offline document cache, labelled cached
listings, and an offline acceptance run.

M2’s real-vdir write acceptance remains an open human check; it does not block
the M3 implementation stages.

## 2. Goals & Non-Goals

- Goals:
  - Show a clear update prompt and activate a waiting service worker only on
    acceptance or the next launch.
  - Offer an install action in Settings and instructions where the platform
    cannot prompt.
  - Cache recently opened Markdown in IndexedDB with a count/byte cap and LRU
    eviction, keyed by vdir and path.
  - Open a cached document offline with a visible “Offline copy” label; explain
    when no copy exists.
  - Label cached folder listings and keep them visually distinct from current
    data.
  - Keep every write unavailable offline; no queue.
  - Prove the shell + cached document survive a full offline restart.
- Non-Goals:
  - Offline highlight/write queue.
  - Image, font, or audio caching beyond the app-shell assets.
  - Background sync.
  - Caching authenticated API responses in the service worker.
  - Custom domain or native wrappers.
  - Full-text search or content prefetch.

## Decisions

- **Prompt update UI** — Use `virtual:pwa-register/react`; the banner/sheet
  appears when a waiting worker exists, offers Update now, and never calls
  skipWaiting on its own.
- **One registration owner** — remove auto-injected registration; `App` owns the
  hook and passes update state to a small prompt.
- **Install in Settings** — use `beforeinstallprompt` when the browser offers it;
  otherwise show iOS “Share → Add to Home Screen” instructions. No interstitial.
- **IndexedDB via `idb`** — documents keyed by `${vdirId}:${path}`; stores
  `{text, version, cachedAt, lastOpenedAt}`; cap 50 documents / 25 MB with LRU
  eviction.
- **Network-first reads** — fetch current text; on success update the cache; on
  network failure fall back to the cache and label it. A cached copy is never
  presented as current.
- **Cache writes only after a successful read** — no partial or unauthorized
  content is stored; disconnect clears the vdir’s cache.
- **Listings cached separately** — bounded per-folder entries fetched at; offline
  labels are mandatory.
- **Writes stay offline-disabled** — the highlight module already refuses
  offline writes; the UI continues to explain.
- **Offline acceptance** — Playwright context offline after a real load + reload;
  the service worker serves the shell and the document cache serves content.

## Roadmap

- [x] 01-update-prompt: prompt on a waiting worker, activate on acceptance — synced — depends on: none
- [x] 02-install-entry: Settings install action and iOS instructions — synced — depends on: none
- [x] 03-doc-cache: IndexedDB document cache, LRU, offline fallback and label — synced — depends on: none
- [x] 04-offline-library: cached listings, labels, and offline error states — synced — depends on: 03
- [x] 05-pwa-acceptance: offline restart E2E, install/update checks, Lighthouse sign-off — synced — depends on: 01, 02, 04

Each numbered stage is a change document using `change.md`. Detail only the next
stage whose dependencies are synced.

## Final acceptance

- [ ] A new deploy shows an update prompt; accepting reloads into the new build.
- [ ] Settings offers install or clear iOS instructions.
- [ ] A recently opened note opens offline after an app restart and is labelled.
- [ ] An uncached note explains the offline state instead of blanking.
- [ ] A cached folder listing is labelled; writes are unavailable offline.
- [ ] Lighthouse reports installable PWA; the shell and cached note survive a
      cold offline launch.
