# Feature: Connection
Establish, verify, and maintain access to exactly one Stratofold vdir.

## Requirements

- `CONNECT-PARSE` — Parse the connection string locally.
  When the reader submits a connection string, MarkIt shall parse it in the browser without a network request and reject malformed or unknown-version values with an inline explanation.
  Rationale: Setup errors should be caught before a secret is sent anywhere.
  Fit: A malformed value produces an inline error and zero network requests; a valid value produces origin, vdir id, and token.

- `CONNECT-DISCLOSE` — Disclose where the token is stored.
  MarkIt shall state on the connect screen that the access token is stored on this device and can be removed by disconnecting.
  Rationale: The credential persists in browser storage; the user must know before connecting.
  Fit: The sentence is visible before the Connect action, without opening a modal or settings screen.

- `CONNECT-VERIFY` — Verify before saving.
  Before persisting a connection, MarkIt shall call the token scope endpoint and show the vdir name and token role.
  Rationale: A remembered broken credential is worse than a failed first attempt.
  Fit: An invalid, expired, or revoked token shows an error and leaves no connection in storage.

- `CONNECT-PERSIST` — Persist only the usable parts.
  When the reader confirms a verified connection, MarkIt shall store the origin, vdir id, token, vdir name, and role on the device and shall discard the original connection string.
  Rationale: The client needs the three parts; the opaque string is a one-time secret.
  Fit: Relaunching the app restores the connection; the stored value contains no `sfconn_v1_` prefix.

- `CONNECT-ROLE` — Respect the token role.
  While the stored token has the `viewer` role, MarkIt shall provide reading and shall not render controls that create or remove highlights.
  Rationale: A read-only share should not advertise actions the server will reject.
  Fit: No Highlight or Remove affordance appears in the reader; an editor token shows them.

- `CONNECT-DISCONNECT` — Disconnect completely.
  When the reader disconnects, MarkIt shall remove the stored token, reading positions, and cached documents for that vdir, and shall return to the connect screen.
  Rationale: Disconnecting is the user's way to remove the secret from the device.
  Fit: Reloading shows the connect screen; no document cache entries remain for that vdir.

- `CONNECT-FAILURE` — Distinguish setup failures.
  If verification fails, then MarkIt shall distinguish a malformed string, an unreachable server, an unauthorized token, and an inaccessible vdir, and shall offer the applicable next action.
  Rationale: “Something went wrong” gives the reader nothing to do.
  Fit: Each class produces a distinct message and at least one of Retry, Paste another string, or Reconnect.

- `CONNECT-SECRET` — Keep credentials out of observable surfaces.
  MarkIt shall not place the connection string or token in a URL, query, fragment, log, error message, source file, or request to an origin other than the embedded Stratofold origin.
  Rationale: A bearer secret in history or logs is a permanent leak.
  Fit: Routes, history, console output, and the built bundle contain neither `sfconn_v1_` nor `sf_v1_`; network requests target only the embedded origin.
