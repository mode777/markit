# Feature: Library
Browse the folders and Markdown documents in the connected vdir.

## Requirements

- `LIST-ROOT` — Open at the vdir root.
  When a verified connection is restored or created, MarkIt shall list the vdir root.
  Rationale: The reader expects the app to open where their notes begin.
  Fit: A verified connection lands on the root listing, not an empty screen or a previously deep path.

- `LIST-MARKDOWN` — Show Markdown files only.
  MarkIt shall show directories and files whose names end in `.md` or `.markdown`, compared case-insensitively, and shall hide other files.
  Rationale: MarkIt is a reader; showing non-Markdown files invites broken opens.
  Fit: A folder containing `note.md`, `NOTE.MD`, `readme.markdown`, `image.png`, and `notes.txt` shows the three Markdown files and any subfolders.

- `LIST-ORDER` — Folders first, then alphabetical.
  MarkIt shall order directories before files and sort each group case-insensitively by name.
  Rationale: Predictable ordering lets the reader build a spatial memory of their notes.
  Fit: The order is stable across refreshes and locale case differences do not interleave files and folders.

- `LIST-NAVIGATE` — Navigate folders with context.
  When the reader opens a folder, MarkIt shall show that folder’s entries with a breadcrumb of the path and shall restore the previous folder scroll offset when navigating back.
  Rationale: A phone reader needs to know where they are and to recover their place.
  Fit: Three levels deep, the breadcrumb names the path; back returns to the same scroll offset.

- `LIST-REFRESH` — Refresh without losing context.
  When the reader pulls to refresh, MarkIt shall re-list the current folder and keep the existing entries visible until the new result arrives.
  Rationale: A failed refresh must not blank a usable list.
  Fit: On success, changes appear; on failure, the old list remains with an error notice and Retry.

- `LIST-EMPTY` — Explain an empty folder.
  If a folder has no Markdown, then MarkIt shall say “No Markdown here.”
  Rationale: An empty area is indistinguishable from a bug.
  Fit: An empty folder renders the sentence and no placeholder rows.

- `LIST-ERROR` — Explain a failed listing.
  If listing a folder fails, then MarkIt shall show the failure class and a Retry action without a blank screen.
  Rationale: The reader needs to know whether the folder is empty, the server is down, or access was lost.
  Fit: Each failure class renders a distinct message with Retry.

- `LIST-LOADING` — Show a quiet listing state.
  While a folder is loading, MarkIt shall show a quiet loading indication; when refreshing a loaded folder, it shall keep the current entries visible until the new result arrives.
  Rationale: A blank flash or disappearing list makes a slow connection feel broken.
  Fit: First load shows a loading line; a refresh leaves rows visible and marks refresh activity.

- `LIST-REFRESH-CONTROL` — Provide an accessible refresh action.
  MarkIt shall expose a focusable refresh control in addition to the pull gesture.
  Rationale: A gesture-only action excludes keyboard and assistive-technology users.
  Fit: A button with an accessible name refreshes the current folder.

- `LIST-CACHED` — Use a labelled cached listing when offline.
  While the device is offline, MarkIt shall show the most recent successful listing for a visited folder and shall label it as cached.
  Rationale: Re-entering a known folder should not dead-end when the network is gone.
  Fit: A visited folder opens offline with a visible cached label; an unvisited folder shows the offline explanation.
