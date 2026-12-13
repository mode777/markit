# Change: 04-offline-library
Status: synced
Created: 2026-12-13
Parent: change-m3-offline

## 1. Proposal

The reader now opens cached documents offline, but the library still dead-ends on
a failed listing. This stage caches the most recent listing per folder, falls back
to it on offline/network failure, and labels it explicitly. Disconnect clears it.

## 2. Goals & Non-Goals

- Goals:
  - Cache sorted/filtered listings by `${vdirId}:${path}` with entries and cachedAt.
  - Bound the cache to 100 folders with LRU eviction.
  - Fall back on offline/network failure and show a “Cached listing” label.
  - Keep live entries visible if a refresh fails.
  - Clear the vdir’s listings on disconnect.
- Non-Goals:
  - Offline writes.
  - Background refresh.
  - Caching file metadata beyond the listing rows.

## 3. Added / Changed / Removed Requirements

### Added
None. This implements `LIST-CACHED` and `PWA-CACHED-LISTING`.

## 4. Architecture Changes

- Add `src/lib/storage/listingCache.ts` using IndexedDB (`markit-listings`) with a vdir index and LRU cap.
- Library load becomes network-first; cache on success; fall back on retryable/offline failure.
- Add a cached-listing badge.
- Disconnect clears the vdir’s cached listings alongside documents.

## 5. Risks & Mitigations

| Risk | Mitigation |
|---|---|
| A cached folder looks live | Explicit “Cached listing” label |
| Cache grows per folder | 100-entry LRU cap |
| Refresh failure blanks the list | Keep current entries and show inline error |
| Disconnect leaves metadata | Clear vdir listings on disconnect |
| Cache errors block browsing | All cache operations are best-effort |

## 6. Acceptance Criteria & Validation

- [x] AC1 listing cache round-trip and key isolation — validate: cache tests.
- [x] AC2 LRU cap eviction — validate: cache test.
- [x] AC3 offline/network fallback displays cached rows and label — validate: library component test.
- [x] AC4 no cache keeps the existing network error — validate: library test.
- [x] AC5 network success refreshes the cache — validate: library test.
- [x] AC6 disconnect clears listings — validate: cache test/provider code.
- [x] AC7 lint/typecheck/tests — validate: `npm run verify`.

## 7. Questions & Decisions

- [x] Q1: Cache raw or filtered listings? → Filtered/sorted presentation rows are enough for the phone.
- [x] Q2: Label placement? → A quiet badge near the folder title.
- [x] Q3: Cache listings in the same DB as documents? → Separate store/database keeps eviction policies independent.

## 8. Implementation Plan

- [x] T1 Add listing cache and tests — `listingCache.ts`, `listingCache.test.ts`
- [x] T2 Wire network-first fallback and label — `LibraryScreen.tsx`, CSS, disconnect clearing
- [x] T3 Add library fallback tests and run the gate — `LibraryScreen.test.tsx`, `npm run verify`
