# Project memory
Recurring, project-wide lessons only. Not a session log.

- Chrome headless on macOS enforces a 500 px minimum window width, so `--window-size=320` screenshots crop a 500 px layout instead of rendering a phone viewport. Use CDP `Emulation.setDeviceMetricsOverride` or a Playwright viewport for 320/390 checks. Evidence: `innerWidth` was 500 at `--window-size=320`, and 320 after the CDP override (2026-12-13).
