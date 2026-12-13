# Multi-stage change: M1 reading loop
Status: ready
Created: 2026-12-13

## 1. Proposal

M0 is deployed but renders only a launch shell. M1 turns MarkIt into a reader:
connect to one Stratofold vdir with a connection string, browse its Markdown in
folders, open a document in the phone reading view, and return to the same
place. It deliberately stops before highlights; annotation is M2.

## 2. Goals & Non-Goals

- Goals:
  - Connect by pasting a connection string; verify the token before saving; show
    the vdir and role; restore on launch; disconnect cleanly.
  - Browse the vdir root and nested folders; show folders plus `.md`/`.markdown`
    only; folders-first alphabetical; breadcrumbs; refresh; empty/error states.
  - Render GFM (headings, lists, quotes, code, tables, links) through a custom
    mdast renderer that keeps source offsets and injects no raw HTML.
  - Open `/read?path=…`, restore a per-document reading position, and return to
    the same folder.
  - Offer text size and line height controls, persisted on the device.
  - Keep the phone layout usable at 320–430 px with no horizontal page scroll.
- Non-goals:
  - Creating, removing, or persisting highlights (M2).
  - Offline document cache and cached listings (M3).
  - Full theme/typeface settings, search, bookmarks, images, or multiple vdirs.
  - Writing any file to Stratofold in M1.

## Decisions

- **React Router with query paths** — `/browse?path=…` and `/read?path=…`; paths
  with reserved characters stay unambiguous, and the Pages 404 fallback already
  boots the shell.
- **Connection in React context** — one `StratofoldClient`, one stored connection;
  localStorage key `markit.connection.v1`; no raw connection string is stored.
- **No offline cache in M1** — `LIST-CACHED` and offline reader states stay in M3;
  M1 is online-first.
- **Custom mdast renderer** — text runs carry `data-src-start/end`; `==…==` is
  rendered but never written; raw HTML is not rendered.
- **Reading position in localStorage** — keyed by vdir id plus path, bounded to
  recent documents; IndexedDB arrives with the offline cache.
- **Real-token acceptance is human-supplied** — CI uses fixtures or route mocks;
  the final M1 acceptance needs a test editor token supplied out-of-band, never
  committed or pasted into a URL.
- **Minimal settings in M1** — connection status, role, disconnect, text size, and
  line height; full theme/typeface work stays M4.

## Roadmap

- [x] 01-connection: routes, connect/verify/persist, restore, role display, disconnect — synced — depends on: none
- [x] 02-library: root and folder browsing, Markdown filter, order, breadcrumbs, refresh, empty/error — synced — depends on: 01
- [x] 03-markdown: GFM mdast renderer, source offsets, safe links, existing-highlight rendering — synced — depends on: none
- [x] 04-reader: read route, document load, chrome, back, reading position, phone layout — synced — depends on: 02, 03
- [x] 05-reading-comfort: persisted text size and line-height controls — synced — depends on: 04

Each numbered stage is a change document using `change.md`. Detail only the next
stage whose dependencies are synced.

## Final acceptance

The automated M1 gate is green. The real-vdir exit check still needs a human and
a test editor token supplied out-of-band; never commit the token or put it in a
URL.

- [ ] Connect to a real Stratofold vdir with an editor token.
- [ ] Navigate three levels, open a GFM note, read it, leave, and return to the
      same position.
- [ ] Confirm a viewer token shows no writing affordances and no console errors.
- [ ] Confirm no horizontal overflow at 320 px.
