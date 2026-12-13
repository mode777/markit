# 0002 — Highlights live in the Markdown as `==text==`

Status: Accepted (2026-12-13)

## Context

The reader marks passages for later. The notes already live as Markdown files
and are read in Obsidian and other tools. Storing highlights only inside MarkIt
would make them invisible everywhere else and would require MarkIt to own a
database it does not have.

Obsidian treats `==text==` as a highlight. It is plain text, survives outside
Obsidian, and degrades readably in tools that do not support it.

## Decision

A highlight is written into the source file as `==text==` around the selected
range. Reads render the marker; writes insert or delete only the four marker
characters at exact source offsets and upload the file conditionally with
`ifVersion`. There is no sidecar file, no annotations collection, and no local
annotation database.

## Consequences

- Highlights work in Obsidian, on the desktop, and after MarkIt is gone.
- The user needs an **editor** token to highlight; a viewer token is read-only.
- Writes race with other editors by design. The conditional upload turns that
  into an explicit conflict rather than silent loss.
- The app must map rendered selections back to source offsets and must edit the
  original text without re-serializing it. This is the riskiest component and
  gets the most tests.
- Highlight styling is limited to what the format can express. Colours and notes
  are not available in v1. Selections that overlap an existing mark are merged
  into one range instead of producing nested markers.

## Rejected alternatives

- **Sidecar JSON per file** — invisible to every other Markdown tool, adds a
  second file to keep in sync, and doubles the write surface.
- **A Stratofold/PocketBase annotations collection** — requires schema and
  server ownership that a static app does not have, and splits the note from its
  marks.
- **HTML `<mark>` in the file** — valid HTML, but noisy in source view and not
  the Obsidian convention.
- **Local-only highlights** — simple, but they would not survive a device change
  and would contradict the file-native promise.
