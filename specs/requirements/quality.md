# Feature: Quality gates
Keep every change linted, type-checked, tested, and free of shipped credentials.

## Requirements

- `QUALITY-LINT` — Provide a repeatable lint gate.
  The project shall provide a lint command that fails on ESLint errors.
  Rationale: Markdown and selection code is easy to get subtly wrong.
  Fit: `npm run lint` exits 0 on the clean tree; an intentional lint error exits non-zero.

- `QUALITY-TYPECHECK` — Provide a standalone typecheck.
  The project shall provide a TypeScript check that runs without producing a bundle.
  Rationale: Type errors should surface before and independently of the production build.
  Fit: `npm run typecheck` exits 0 on the clean tree.

- `QUALITY-UNIT` — Run component tests in a DOM.
  The project shall run component tests in a jsdom environment.
  Rationale: The reader and highlight UI need a fast test seam without a browser.
  Fit: `npm test` executes the app-shell test and exits 0.

- `QUALITY-SECRETS` — Reject credential-shaped build output.
  The build gate shall reject credential-shaped strings in the production output.
  Rationale: GitHub Pages is public; the bundle is the last place a token can leak.
  Fit: The scan passes on a clean `dist/` and fails on a fixture containing `sfconn_v1_` or `sf_v1_` followed by a plausible payload.

- `QUALITY-GATE` — Expose one local gate.
  The project shall expose one command that runs every local quality gate in order.
  Rationale: CI and contributors should not assemble checks from memory.
  Fit: `npm run verify` runs lint, typecheck, tests, build, and the credential scan, and fails on the first failure.
