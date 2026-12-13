# MarkIt
> A phone-first PWA that turns one Stratofold virtual directory of Markdown into a calm reading library where highlights are saved in the files as Obsidian-compatible `==text==`.

## Scope
- In: connecting to exactly one Stratofold vdir with a connection string; browsing its folders and Markdown files; a typographic phone reader; creating and removing highlights by editing the Markdown; local typography preferences; reading-position memory; installable PWA with a cached app shell and recent-document cache.
- Out: a MarkIt backend, accounts, multi-vdir or cross-vdir browsing, note creation or prose editing, collaboration, full-text search, highlights with notes or colours, inline images in v1 (planned post-v1 as M5; see `docs/plan.md`), native app-store clients, analytics.

## Users
- Reader and Stratofold owner: keeps Markdown on a server they control and wants to read and mark passages on a phone without moving the notes into another app.
- Reader with a shared vdir: has a viewer or editor token for someone else's vdir and expects the same reading experience, capped by the token's role.

## Goals
- A new reader connects with a pasted connection string and opens a document in under one minute without documentation.
- A cached document opens in under one second on a mid-range phone.
- Highlighting is one tap after selection; the result appears immediately and the upload completes in the background.
- Zero silent content loss when the file changes concurrently.
- Installable PWA; Lighthouse mobile performance ≥ 90 and accessibility ≥ 95.
- Works on iOS Safari 17+ and Chrome Android 120+ at 320–430 px widths.

## Non-goals
- Competing with Obsidian as an editor, search tool, or sync service.
- Storing annotations outside the Markdown file.
- Serving content to anyone who does not already have Stratofold access.
- Loading remote images from third-party origins; image support is limited to the same vdir.
- Working on desktop as a first-class layout; desktop is a fallback.

## Glossary
- **Stratofold**: A self-hosted file manager that exposes virtual directories over HTTPS with scoped bearer tokens.
- **vdir**: One virtual directory on a Stratofold instance; all MarkIt data access is scoped to one vdir.
- **Connection string**: An opaque `sfconn_v1_…` value containing the Stratofold origin, vdir id, and plaintext token. A bearer secret, not a URL.
- **Access token**: An `sf_v1_…` bearer credential with `viewer` or `editor` role, scoped to one vdir.
- **Content version**: The opaque validator returned by Stratofold `list`/`stat` and sent back as `If-Match` on upload; the file server's ETag is its quoted form.
- **Highlight**: The exact text `==` + selected content + `==` in the Markdown source, rendered as a marker wash.
- **Source offset**: A UTF-16 index into the exact Markdown string, used to edit bytes surgically.
- **Reader**: The full-screen Markdown reading view.
- **Library**: The folder and document list.
