# Change: 03-doc-cache
Status: synced
Created: 2026-12-13
Parent: change-m3-offline

## 1. Proposal

The app shell can survive offline, but a note cannot. This stage adds a bounded
IndexedDB document cache: successful reads populate it, offline/network failures
fall back to it, and the reader labels the fallback as an offline copy. The cache
is explicit application data, not service-worker HTTP caching.

## 2. Goals & Non-Goals

- Goals:
  - Store Markdown by `${vdirId}:${path}` with text, version, cachedAt, and lastOpenedAt.
  - Enforce 50 documents / 25 MB with LRU eviction; skip a single oversized note.
  - Read the network first and update the cache on every success.
  - Fall back to cache on offline/network failure; label “Offline copy”.
  - Explain when no cached copy exists.
  - Clear the vdir cache on disconnect.
- Non-Goals:
  - Cached listings (stage 04).
  - Image or font caching.
  - Offline writes.
  - Service-worker API caching.

## 3. Added / Changed / Removed Requirements

### Added
None. This implements `PWA-CACHE` and `PWA-OFFLINE-DOC`.

### Changed
None.

### Removed
None.

## 4. Architecture Changes

- Add `src/lib/storage/documentCache.ts` using `idb`, a `documents` object store, a vdir index, and LRU eviction.
- Reader load becomes network-first: cache on success; on a network/offline failure read the cache, set an offline flag, or show the existing error if absent.
- Add an offline-copy label to the reader.
- Extend disconnect to delete the vdir’s cached documents.
- Add `fake-indexeddb` for tests.

## 5. Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Storage grows unbounded | 50 doc/25 MB cap, LRU, skip oversized notes |
| Cached text is mistaken for current | Only fallback on failure; always show “Offline copy” |
| A stale cache survives reconnection | Network-first reads; success overwrites; version recorded |
| Disconnect leaves private text | Delete all vdir documents before clearing the connection |
| IDB unavailable/private mode | Cache failures are non-fatal; reading still works online |
| Quota errors | Catch cache writes; never block the reader |

## 6. Acceptance Criteria & Validation

- [x] AC1 cache round-trip and key isolation — validate: document cache tests.
- [x] AC2 count cap evicts the least recently opened — validate: cache test.
- [x] AC3 disconnect clears that vdir only — validate: cache test.
- [x] AC4 offline read renders cached text with the label — validate: reader component test.
- [x] AC5 uncached offline shows the explanation — validate: reader component test.
- [x] AC6 network success refreshes the cache — validate: reader component test.
- [x] AC7 lint/typecheck/tests pass — validate: `npm run verify`.

## 7. Questions & Decisions

- [x] Q1: IndexedDB or localStorage for documents? → IndexedDB; capacity and structured records.
- [x] Q2: Cache API responses in Workbox? → No; explicit IDB only.
- [x] Q3: Offline label placement? → A quiet badge above the document title.
- [x] Q4: Cache on viewer tokens? → Yes; the user can read those notes offline. Disconnect clears them.
- [x] Q5: Failure kinds that use the cache? → Network/offline only; auth/forbidden/not-found remain errors.

## 8. Implementation Plan

- [x] T1 Add the IndexedDB document cache and tests — `documentCache.ts`, `documentCache.test.ts`, test setup
- [x] T2 Wire network-first reads, fallback, label, and disconnect clearing — `ReaderScreen.tsx`, `ConnectionProvider.tsx`, reader CSS
- [x] T3 Add reader cache/offline tests and run the gate — `ReaderOffline.test.tsx`, `npm run verify`
