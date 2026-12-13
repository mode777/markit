# Feature: Highlights
Create and remove Obsidian-compatible highlights by editing the Markdown source safely.

## Requirements

- `HL-RENDER` — Render existing highlights as marks.
  Where the Markdown contains `==text==`, MarkIt shall render `text` with a marker wash and shall not display the `==` delimiters in the reading view.
  Rationale: The file format and the reading presentation should differ only where necessary.
  Fit: `This is ==important==.` displays “This is important.” with the word marked; code spans containing `==` are untouched.

- `HL-OFFER` — Offer highlighting only when it can work.
  While the token role is `editor` and the selection is non-empty, within one block, outside code, and not overlapping a highlight, MarkIt shall show a Highlight action; otherwise it shall explain why the action is unavailable or omit it.
  Rationale: A control that always fails teaches the reader to distrust the app.
  Fit: Editor selections show Highlight; viewer selections do not; a cross-block selection shows the single-paragraph explanation.

- `HL-MAP` — Map the selection to exact source offsets.
  When the reader confirms Highlight, MarkIt shall map the selection endpoints through rendered text runs to UTF-16 source offsets, trim surrounding whitespace, and reject a range that crosses a block boundary.
  Rationale: The upload replaces the whole file, so every unrelated byte must remain untouched.
  Fit: Highlighting a phrase inside emphasis, a link, a heading, or a list item produces a marker around exactly that phrase in the source.

- `HL-VERIFY` — Verify before writing.
  Before uploading, MarkIt shall verify that the exact source slice for the range equals the selected visible text after Markdown whitespace normalisation; on a mismatch it shall refuse the write and explain that the selection could not be mapped safely.
  Rationale: A conservative refusal is recoverable; a corrupted note is not.
  Fit: A deliberately mismatched range produces no upload and a visible refusal.

- `HL-WRITE-UI` — Offer highlight actions on a selection.
  When an editor selects text, MarkIt shall show Highlight and Copy actions; a viewer shall see Copy only.
  Rationale: The action must be available where the selection is, with the role enforced.
  Fit: Editor fixture shows both actions; viewer fixture shows only Copy.

- `HL-WRITE-OPTIMISTIC` — Preview the mark, roll back on failure.
  On Highlight, MarkIt shall show the marker immediately; if the write fails, it shall restore the prior source and show the failure.
  Rationale: Upload latency should not make the reader feel unresponsive, but a failed mark must not lie about the file.
  Fit: Success leaves the mark; a rejected upload restores the unmarked source and displays the error.

- `HL-WRITE` — Write only the markers, conditionally.
  When the range is verified, MarkIt shall stat the file, read its current text, insert the two marker pairs at the offsets, upload with the version from stat via `ifVersion`, and refresh its cached text and version.
  Rationale: A conditional write detects a concurrent edit instead of overwriting it.
  Fit: The uploaded text differs from the original only by two `==` insertions; the upload request carries the current `If-Match` version.

- `HL-CONFLICT` — Stop on a concurrent change.
  If the conditional upload is rejected with a conflict, then MarkIt shall stop, re-read the document, and show “This note changed on the server. Reload to see the latest.” without retrying or merging.
  Rationale: An automatic merge can silently discard someone else’s work.
  Fit: A simulated conflict leaves the server text unchanged and shows the conflict state.

- `HL-REMOVE` — Remove a highlight without touching its text.
  When the reader taps an existing highlight and confirms Remove, MarkIt shall delete only that highlight’s two marker pairs using the same verified conditional write protocol.
  Rationale: Un-highlighting should be as safe and reversible as highlighting.
  Fit: The text remains byte-identical apart from the removed markers; other highlights in the file are unchanged.

- `HL-SERIAL` — Serialize writes per file.
  While a write is in flight for a document, MarkIt shall disable further highlight mutations for that file until the write resolves.
  Rationale: Two stat/read/upload sequences racing each other create avoidable conflicts.
  Fit: A rapid second action cannot start before the first completes; the UI shows a saving state.

- `HL-OFFLINE` — Do not queue offline writes.
  While the device is offline, MarkIt shall keep the document readable, explain that highlights need a connection, and shall not create a pending write queue.
  Rationale: A queue would need conflict semantics and persistence that v1 does not have.
  Fit: Highlight actions are unavailable offline; no upload is attempted; no local mutation survives a reload.

- `HL-SOURCE-MAP` — Map a selection to source offsets.
  When the reader selects visible text in the article, MarkIt shall map the range through annotated text runs to UTF-16 source offsets inside one block.
  Rationale: The upload replaces the whole file; every unrelated byte must remain untouched.
  Fit: Selecting a plain phrase, a phrase inside emphasis, or a phrase spanning inline formatting returns the expected source slice.

- `HL-SOURCE-REFUSE` — Refuse unsafe selections with a reason.
  MarkIt shall refuse a selection that is empty, outside the article, spans blocks, intersects code or an image, overlaps an existing highlight, or cannot be reconstructed from its source slice.
  Rationale: A refused highlight is recoverable; a corrupted note is not.
  Fit: Fixtures for each case return the corresponding reason and never a range.

- `HL-SOURCE-VERIFY` — Reconstruct the selected text.
  MarkIt shall parse the candidate source slice, compare its visible text with the selected text after whitespace normalization, and accept only an exact match.
  Rationale: Offsets alone can point at the wrong bytes after a mixed-format selection.
  Fit: A slice with unmatched Markdown syntax fails; a slice with emphasis or a link inside it passes.

- `HL-FEEDBACK-SUCCESS` — Confirm a successful write.
  When a highlight write succeeds, MarkIt shall show the marker immediately and dismiss the selection action.
  Rationale: Silent success leaves the reader unsure whether the file changed.
  Fit: The mark appears and no error is shown.

- `HL-FEEDBACK-FAILURE` — Make a failed write unambiguous.
  If a highlight write fails, then MarkIt shall restore the previous text and show the failure class with the applicable next action.
  Rationale: An optimistic mark that did not persist is a lie about the file.
  Fit: The original document returns and a specific message with an action appears.
