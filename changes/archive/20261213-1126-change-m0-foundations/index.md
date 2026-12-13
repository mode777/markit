# Multi-stage change: M0 foundations
Status: synced
Created: 2026-12-13

## 1. Proposal

MarkIt has a settled baseline but no application code. M0 creates the smallest
deployable foundation: a strict Vite/React/TypeScript app at the `/markit/` base
path, quality gates, the reading design tokens, PWA/manifest setup, and a GitHub
Pages delivery path that scans the bundle for credentials. No connection,
library, reader, or highlight behaviour is implemented in M0.

## 2. Goals & Non-Goals

- Goals:
  - A production build boots from `/markit/` with no feature code.
  - Lint, typecheck, unit tests, and the credential scan run from npm scripts.
  - Design tokens and the self-hosted reading type are in place.
  - The app has a manifest, placeholder icons, and a generated service worker.
  - A deep link refreshes correctly through the Pages 404 fallback.
  - CI builds and uploads the static artifact; the deployment job is the only
    step that needs a human push.
- Non-goals:
  - Connection, library, reader, highlight, and settings behaviour (M1–M2).
  - Offline document cache, update prompt, and install panel (M3).
  - Final brand identity and production icons (placeholder only in M0).
  - Any network call to Stratofold.
  - Pushing, deploying, or publishing from this change.

## Decisions

- **npm + Node 22+** — matches `specs/tech-stack.md`; no second package manager.
- **Vite base `/markit/`** — the repository is a GitHub Pages project site.
- **Self-host Literata** — no third-party font request; the OFL license is committed.
- **Placeholder app icons** — a simple mark is enough to validate the manifest; final brand work is separate. Safe assumption; replace before the first public announcement.
- **Deployment is a human gate** — `nsx-auto` never pushes. The workflow and
  artifact are verified locally; the actual Pages deploy happens after approval.
- **No product routes yet** — the M0 shell proves the base path, tokens, and PWA
  wiring; screens arrive with their feature stages.

## Roadmap

- [x] 01-scaffold: strict Vite + React + TS app builds from `/markit/` — synced — depends on: none
- [x] 02-quality-gates: lint, typecheck, unit test, and credential scan scripts pass — synced — depends on: 01
- [x] 03-design-foundation: tokens, Literata, and base typography render at phone widths — synced — depends on: 01
- [x] 04-pwa-foundation: manifest, placeholder icons, and service worker generated under `/markit/` — synced — depends on: 01, 03
- [x] 05-pages-delivery: 404 fallback, Pages workflow, and local base-path smoke test — synced — depends on: 02, 04

Each numbered stage is a change document using `change.md`. Detail only the next
stage whose dependencies are synced.
