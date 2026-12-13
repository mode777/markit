# Technical choices

## Stack
- Language/runtime: TypeScript 5.9 in strict mode; evergreen browsers; Node.js 22+ for local tooling (current machine: 22.9).
- Frameworks/libraries: React 19.3, Vite 6.4, React Router 7, `@stratofold/client` 0.16, `unified` 11 + `remark-parse` 11 + `remark-gfm` 4 + `remark-highlight-mark` 1.4, `@vitejs/plugin-react` 4.7, `vite-plugin-pwa` 2.0, `idb` 8, ESLint 9, Vitest 4, Testing Library, Playwright 1.66; `fake-indexeddb` for tests.
- Data/storage: Stratofold HTTPS API for documents and writes; localStorage for the connection and preferences; IndexedDB for the document cache.
- Infrastructure/platform: GitHub Pages project site under `/markit/`, built and deployed by GitHub Actions. No MarkIt server, database, or secret store.
- Reading type: self-hosted Literata variable font, four Latin/Latin-Ext normal and italic faces copied from `@fontsource-variable/literata` (dev dependency, SIL OFL); system UI font for chrome.
- License: MIT, with the root `LICENSE` file and matching package metadata.

## Commands
Available now:
- Install: `npm install`
- Build: `npm run build` (`tsc -b && vite build`)
- Run: `npm run dev` (serves at `http://127.0.0.1:5173/markit/`)
- Preview: `npm run preview`
- Lint: `npm run lint`
- Typecheck: `npm run typecheck`
- Test all: `npm test`
- Test watch: `npm run test:watch`
- Pages smoke: `npm run test:pages` (after a build; serves `dist/` under `/markit/`)
- Browser smoke: `npm run test:e2e` (builds, then Playwright uses Chrome at 390×844)
- Credential scan: `npm run check:secrets` (after a build)
- Full gate: `npm run verify` (includes the Pages smoke)

## Conventions
- Vite stays on the 6.x line while the development Node is 22.9; Vite 7 and 8 require Node 22.12 or newer. Revisit when the toolchain Node is upgraded.
- All asset and route URLs derive from `import.meta.env.BASE_URL`; `/markit/` is the production base.
- Markdown source offsets are UTF-16 indices and must match `String.prototype.slice`.
- Writes are surgical string edits; Markdown is never parsed and re-serialized for upload.
- Every upload uses `ifVersion` from `stat`; a conflict stops the write.
- `npm run verify` is the local gate; CI runs the same sequence before deploy.
- Reading colours, type, spacing, and motion values come from `src/styles/tokens.css`; do not hard-code palette values in feature CSS.
- PWA registration is owned by the React `useRegisterSW` hook in `UpdatePrompt`; `injectRegister` is `null`. Do not silently skip waiting. No Workbox runtime-caching route may cover Stratofold API or file responses.
- App icons live in `public/icons/`; the source mark is `icon.svg` and the PNGs are generated from it. They are placeholders until final branding.
- `npm run build` copies `index.html` to `404.html` in `postbuild`; the local Pages server reproduces GitHub Pages’ 404 status for deep links.
- Playwright uses the installed `chrome` channel, not a downloaded browser; the web server is `scripts/serve-dist.mjs`.
- The Markdown renderer builds React elements from mdast; raw HTML is never injected.
- The app never loads third-party scripts, fonts, styles, or images.
- Phone-first: verify 390×844 and 320×568; 44×44 px minimum targets.
- The connection string and token never appear in a URL, query, fragment, log, source file, or built bundle.
- Route paths live in query parameters (`/read?path=…`) so filenames with reserved characters stay unambiguous.
- React Router uses a `basename` derived from `import.meta.env.BASE_URL`; app routes are `/connect`, `/browse`, `/read`, and `/settings`.
- The connection lives in React context and localStorage under `markit.connection.v1`; only `{baseUrl, vdirId, token, vdirName, role, savedAt}` is stored.
- Data-loading screens key state by the requested path and update state only in async callbacks; do not call `setState` synchronously in an effect (React Compiler lint).
- Markdown is parsed once per document; the renderer builds React elements and never injects HTML. Highlight rendering ignores escaped markers and requires non-whitespace content.
- Selection mapping consumes annotated text runs, refuses code/cross-block/overlap/mismatch, and verifies the candidate slice by parsed visible text before any write.
- Highlight writes re-stat and re-read the file, compare the full source, serialize per path, and upload with `ifVersion`; optimistic marks are rolled back on failure.
- Stratofold file responses carry no `Cache-Control`; every client read uses `cache: "no-store"` so a post-write refresh sees the current file.
- Reading positions are 0–1 ratios keyed by vdir and path in `markit.progress.v1`; folder offsets use `markit.library.scroll.v1` in sessionStorage.
- Reading preferences are device-wide in `markit.prefs.v1`; the provider applies `--reading-size` and `--reading-leading` to the document root.
- `history.scrollRestoration` is manual. Explicit navigation must suspend position writes before the route change so a teardown scroll-to-zero cannot overwrite the saved position.

## Boundaries
- Always: conditionally write highlights; verify source slices before editing; label cached content; prompt on service-worker updates.
- Ask first: adding a runtime dependency, changing the credential storage model, adding a backend or proxy, changing the highlight format, adding image rendering, or enabling image loading from remote origins.
- Never: force an upload after a conflict; store the connection string; put a token in a URL; inject raw Markdown HTML; add analytics; cache API responses in the service worker; weaken or delete tests to pass a check.
