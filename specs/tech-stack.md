# Technical choices

## Stack
- Language/runtime: TypeScript in strict mode; evergreen browsers; Node.js 22+ for local tooling.
- Frameworks/libraries: React 19, Vite, React Router, `@stratofold/client`, `unified` + `remark-parse` + `remark-gfm`, `vite-plugin-pwa`, `idb`.
- Data/storage: Stratofold HTTPS API for documents and writes; localStorage for the connection and preferences; IndexedDB for the document cache.
- Infrastructure/platform: GitHub Pages project site under `/markit/`, built and deployed by GitHub Actions. No MarkIt server, database, or secret store.
- Reading type: self-hosted Literata variable font (SIL OFL); system UI font for chrome.
- License: MIT, with the root `LICENSE` file and matching package metadata.

## Commands
Planned after the M0 scaffold; none exist yet.
- Install: `npm install`
- Build: `npm run build`
- Test all: `npm run test`
- Test one: `npm run test -- <pattern>`
- Lint/typecheck: `npm run lint` and `npm run typecheck`
- Run: `npm run dev`
- End-to-end: `npm run test:e2e`

Unknown command details remain `TBD` until the scaffold lands.

## Conventions
- All asset and route URLs derive from `import.meta.env.BASE_URL`; `/markit/` is the production base.
- Markdown source offsets are UTF-16 indices and must match `String.prototype.slice`.
- Writes are surgical string edits; Markdown is never parsed and re-serialized for upload.
- Every upload uses `ifVersion` from `stat`; a conflict stops the write.
- The Markdown renderer builds React elements from mdast; raw HTML is never injected.
- The app never loads third-party scripts, fonts, styles, or images.
- Phone-first: verify 390×844 and 320×568; 44×44 px minimum targets.
- The connection string and token never appear in a URL, query, fragment, log, source file, or built bundle.
- Route paths live in query parameters (`/read?path=…`) so filenames with reserved characters stay unambiguous.

## Boundaries
- Always: conditionally write highlights; verify source slices before editing; label cached content; prompt on service-worker updates.
- Ask first: adding a runtime dependency, changing the credential storage model, adding a backend or proxy, changing the highlight format, adding image rendering, or enabling image loading from remote origins.
- Never: force an upload after a conflict; store the connection string; put a token in a URL; inject raw Markdown HTML; add analytics; cache API responses in the service worker; weaken or delete tests to pass a check.
