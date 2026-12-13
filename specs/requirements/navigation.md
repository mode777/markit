# Feature: Navigation
Move between the app's screens without losing the base path or leaking the credential.

## Requirements

- `APP-ROUTES` — Route the app under the Pages base.
  When a client route is opened directly or navigated to, MarkIt shall render the matching screen under `/markit/` and redirect to `/connect` when a connection is required but absent.
  Rationale: Deep links and refreshes must work on GitHub Pages, and no data screen may render without a credential.
  Fit: `/markit/` routes to connect when disconnected and to the library when connected; `/markit/settings` and `/markit/read?path=…` boot through the 404 shell.
