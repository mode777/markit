# Change: 01-scaffold
Status: synced
Created: 2026-12-13
Parent: change-m0-foundations

## 1. Proposal

MarkIt has a settled baseline and no application code. This stage creates the
smallest buildable Vite + React + TypeScript workspace at the GitHub Pages base
path `/markit/`. It establishes the app shell, package metadata, and the
production build; feature screens, design tokens, PWA wiring, and delivery
automation follow in later M0 stages.

## 2. Goals & Non-Goals

- Goals:
  - `npm install` and `npm run build` work from a clean checkout.
  - The dev server serves the shell at `/markit/`.
  - Production asset URLs carry the `/markit/` base path.
  - The package declares MIT and the repository carries the license text.
  - Strict TypeScript is enabled for the app and the Vite config.
- Non-goals:
  - Routing, connection, library, reader, or highlight behaviour.
  - Design tokens or the reading font (stage 03).
  - Lint, unit-test, secret-scan, or CI gates (stages 02 and 05).
  - PWA manifest, icons, or service worker (stage 04).

## 3. Added / Changed / Removed Requirements

### Added
- `BUILD-STATIC` — When the production bundle is served from `/markit/`, MarkIt shall render its shell using only same-origin assets.
  Rationale: The project is a GitHub Pages site with no backend.
  Fit: `dist/index.html` references `/markit/assets/…`; the dev server returns the shell at `/markit/`; the HTML/CSS load no third-party asset.
- `BUILD-LICENSE` — The distributed package shall declare the MIT license and include its text.
  Rationale: MarkIt is published under MIT.
  Fit: `package.json` has `"license": "MIT"` and the root `LICENSE` is the MIT text.
- `BUILD-STRICT` — The production build shall compile the app under TypeScript strict mode.
  Rationale: The API boundary and Markdown offset code need strict typing.
  Fit: `npm run build` runs `tsc -b` with `"strict": true`; a type error fails the build.

### Changed
None.

### Removed
None.

## 4. Architecture Changes

- **App shell** — Add `src/main.tsx`, `src/App.tsx`, and `src/index.css`; the shell is a single heading and sentence, not a product screen.
- **Build** — Add Vite with `base: "/markit/"`, React plugin, and TypeScript project references (`tsconfig.app.json`, `tsconfig.node.json`).
- **Package** — Add `package.json` with npm scripts, React 19, Vite, TypeScript, and `"license": "MIT"`.
- **No module behaviour** — Connection, library, reader, and highlight specs remain unchanged and unimplemented.

## 5. Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Base path is wrong in the built asset URLs | Inspect `dist/index.html` and smoke the dev server at `/markit/` |
| TypeScript config is too loose for later Markdown offsets | Enable `strict`, `noUnusedLocals`, `noUnusedParameters`, and `noFallthroughCasesInSwitch` now |
| Node version drift between machines | Declare `engines.node` ≥ 22 in `package.json` |

## 6. Acceptance Criteria & Validation

- [x] AC1 `BUILD-STATIC`: production and dev shells load under `/markit/` — validate: `npm run build`, inspect `dist/index.html`, start `npm run dev`, `curl -fsS http://127.0.0.1:5173/markit/`.
- [x] AC2 `BUILD-LICENSE`: MIT is declared — validate: `node -e "const p=require('./package.json'); if(p.license!=='MIT') process.exit(1)"` and `test -f LICENSE`.
- [x] AC3 `BUILD-STRICT`: strict TypeScript is part of the build — validate: `npm run build` passes; inspect `tsconfig.app.json` for `"strict": true` and the build script for `tsc -b`.

## 7. Questions & Decisions

- [x] Q1: Add React Router in this stage? → No; no product routes exist yet. Add it with the first routed screen in M1.
- [x] Q2: Install the PWA plugin now? → No; stage 04 owns manifest and service-worker wiring.
- [x] Q3: Pin exact dependency versions? → Use caret ranges plus the committed `package-lock.json`; exact resolution is locked.
- [x] Q4: Add a UI framework? → No; plain CSS per `specs/tech-stack.md`.

## 8. Implementation Plan

- [x] T1 Create the minimal buildable app — files: `package.json`, `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`, `vite.config.ts`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src/index.css` — verify: `npm install`, `npm run build`, then `npm run dev` and `curl -fsS http://127.0.0.1:5173/markit/`.
