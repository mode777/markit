# Product

## One sentence

MarkIt turns a Stratofold virtual directory of Markdown into a quiet, phone-sized
reading room where highlights are written back into the files themselves.

## Who it is for

Someone who already keeps notes as Markdown on a machine they control and
exposes that folder through Stratofold. They read on a phone in short sessions —
on a commute, in a queue, in bed — and want the focus of a good e-reader without
moving their notes into yet another silo.

They are comfortable minting an access token. They are not looking for a
collaborative editor, a task manager, or a second brain.

## Jobs to be done

- **Connect once.** “Let me point this at my notes folder without configuring a
  server.”
- **Find something to read.** “Show me the folders and documents I already
  have.”
- **Read comfortably.** “Make this feel like a book, not a web page.”
- **Keep the good part.** “Let me mark a sentence so I can find it later,
  without leaving the file format I already use.”
- **Trust it.** “Don't lose my file, don't leak my token, don't surprise me.”

## Principles

1. **The text is the interface.** Chrome exists to get out of the way. A reader
   screen is type, margins, and a thin sense of place.
2. **One thumb.** Primary actions sit in the lower third. Nothing important
   lives in a top corner.
3. **File-native, not app-native.** A highlight is `==text==` in the Markdown.
   Delete MarkIt and the highlights remain.
4. **No silent writes.** The app never overwrites a document that changed
   underneath it. A conflict is a conversation, not a merge.
5. **Calm failure.** Offline, expired token, missing file, read-only token: each
   gets a sentence a human can act on.

## Core flows

### Connect

1. First launch explains, in three short lines, that MarkIt reads one Stratofold
   folder and stores its access token on this device.
2. The user pastes an `sfconn_v1_…` connection string (paste is the primary
   action; typing is possible but not encouraged).
3. MarkIt parses locally, calls `tokenInfo()`, and shows the vdir name and role.
4. **Connect** persists the three parts — origin, vdir id, token — and opens the
   library. The original string is discarded.
5. A viewer token connects in read-only mode. An editor token enables
   highlighting.

Failure states: malformed string, unreachable server, invalid/expired/revoked
token, vdir no longer accessible. Each offers **Paste another string** and, where
relevant, **Retry**.

### Browse

- Root shows folders first, then Markdown files, alphabetically, case-insensitive.
- Only `.md` and `.markdown` are shown. Other files are hidden in v1 rather than
  shown disabled.
- A folder row shows its name and chevron; a document row shows its title (first
  ATX H1 when cheaply known, otherwise filename without extension), a relative
  modified time, and estimated reading time when the file has been read before.
- The header is a breadcrumb, not a title bar: current folder name, with back
  navigation by tap or system gesture.
- Pull to refresh. Long lists keep scroll position when returning from a
  document.
- Empty folder: “No Markdown here.” Error: “Couldn't reach Stratofold.” with
  Retry.

### Read

- Full-bleed paper. The document title is the first heading; no duplicate
  title bar.
- Tap the middle of the page to toggle chrome; tap the top-left back target to
  return. System back works.
- A hairline progress indicator sits at the very bottom, above the safe area.
- Reading position is remembered per file and restored on return.
- Links: internal Markdown links navigate within the vdir when the target
  exists; external links open in a new tab with `rel="noopener noreferrer"`.
- Images are deferred. v1 renders a short placeholder instead of a broken image
  or a request that cannot carry the token.

### Highlight

1. Long-press selects text using the platform selection UI.
2. A compact action shelf docks at the bottom of the screen: **Highlight**,
   **Copy**.
3. **Highlight** maps the selection to exact source offsets, trims surrounding
   whitespace, and writes one highlight per block. A selection over several
   paragraphs, list items, or table cells becomes several marks rather than one
   spanning construct. If a range starts or ends inside bold, emphasis, or a
   link, it is split at that boundary so the markers never land inside Markdown
   syntax.
4. MarkIt places `==` markers around each range and uploads with `ifVersion`.
   A selection that overlaps or touches an existing highlight merges into one;
   selecting text that is already fully highlighted does nothing.
5. Success is silent apart from the highlight appearing. Failure keeps the
   selection and explains: read-only token, offline, file changed, server error.
6. Tapping an existing highlight opens a small **Remove highlight** action.
   Removing deletes only the two marker pairs, leaving the text untouched.

There are no notes attached to highlights in v1. The highlight itself is the
note.

### Settings

- Connection: vdir name, role, last verified; **Reconnect**, **Disconnect**
  (clears the token from this device).
- Reading: theme (Paper / Night / system), text size, line height, typeface
  (serif / sans).
- About: version, install instructions, “Highlights are stored in your Markdown
  files.”

## Scope

| Included in v1 | Later | Never (for now) |
| --- | --- | --- |
| Connection string connect + verify | Multiple connections | Accounts or a MarkIt cloud |
| Folder browsing, Markdown filter | Full-text search | Collaborative editing |
| GFM reading view | Table of contents sheet | Note creation/deletion |
| Selection → `==highlight==` | Bookmarks and reading stats | Annotation comments |
| Remove highlight | Offline highlight queue | Sync engine / conflict merge UI |
| Typography + theme settings | Inline images from the same vdir (M5) | Mobile app stores |
| PWA install + app-shell cache | Share a document link | Telemetry |
| Recent-document offline cache | | |
| Reading position memory | | |

## Success criteria

- A new user connects and opens a document in under a minute without help.
- A cached document opens in under a second on a mid-range phone.
- Highlighting feels like marking paper: actions within one tap, result
  visible immediately, upload completes in the background.
- Zero cases of silent content loss under concurrent edits.
- Lighthouse: installable PWA, accessibility ≥ 95, performance ≥ 90 on mobile.
- Works on iOS Safari 17+ and Chrome Android 120+.

## Open questions

- **Token at rest.** localStorage is the pragmatic choice for a static PWA, but
  any script on the origin can read it. Mitigation: no third-party code, strict
  CSP, and an explicit note on the connect screen. Revisit only if the threat
  model changes.
- **Title inference.** Reading the first heading requires fetching every file.
  v1 uses filenames in the library and shows the real title after opening;
  optional probing can be added if it stays cheap.
- **Images.** Planned as M5 in [`plan.md`](./plan.md): images in the same vdir
  are resolved through `temporaryUrl`, never a token-bearing URL. Open: whether
  to cache images for offline reading, and how to handle 24-hour link expiry in
  a very long reading session. Remote images stay out of scope.
