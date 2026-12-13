# Project memory
Recurring, project-wide lessons only. Not a session log.

- Chrome headless on macOS enforces a 500 px minimum window width, so `--window-size=320` screenshots crop a 500 px layout instead of rendering a phone viewport. Use CDP `Emulation.setDeviceMetricsOverride` or a Playwright viewport for 320/390 checks. Evidence: `innerWidth` was 500 at `--window-size=320`, and 320 after the CDP override (2026-12-13).
- React 19's compiler lint rejects synchronous `setState` in `useEffect` and manual memoization that captures mutable state. For data loads, key the state by path and set it only from async callbacks; keep event handlers as plain functions unless profiling justifies memoization. Evidence: lint errors in `LibraryScreen` (2026-12-13).
- In this SPA, route teardown can clamp `scrollY` to 0 before effect cleanup, so cleanup-based scroll saves overwrite the real position with zero. Save stable positions on scroll, suspend writes on explicit navigation, and never trust a teardown scroll value. Evidence: reader/library position E2E failures (2026-12-13).

- Fixed-bottom action bars can sit behind iOS browser chrome even when the viewport appears to have room. Anchor transient actions to the selection/mark rect and choose below/above placement from the visual viewport. Evidence: highlight bar was invisible in a phone screenshot until anchored (2026-12-13).
