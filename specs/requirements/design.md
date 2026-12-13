# Feature: Reading design foundation
Give the app a calm, book-like visual system before product screens are built.

## Requirements

- `DESIGN-TOKENS` — Define and use paper and night colour tokens.
  MarkIt shall define paper and night tokens for paper, ink, muted ink, rules, selection, and highlight, and shall use them for the shell.
  Rationale: Colour is a reading-comfort decision, not a per-component choice.
  Fit: `src/styles/tokens.css` declares both themes; body background and text derive from the tokens; a dark system preference selects the night values.

- `DESIGN-TYPE` — Set reading text in self-hosted Literata.
  MarkIt shall render reading text in self-hosted Literata at 19 px with 1.65 line height and a 32–36 character measure on a 390 px viewport, falling back to serif.
  Rationale: The reader should feel like a pocket edition, not a web page.
  Fit: Built CSS references hashed woff2 assets; a 390 px screenshot shows the reading face and measure; the fallback stack is serif.

- `DESIGN-SELF-HOSTED` — Load no third-party fonts or styles.
  The production app shall not request fonts, styles, or scripts from a third-party origin.
  Rationale: The app must work offline as a PWA and must not leak the reader's IP to a CDN.
  Fit: Built HTML/CSS contains no external font or stylesheet URL; font files are served from the app origin.

- `DESIGN-PHONE` — Fit phone widths without horizontal scrolling.
  The shell shall fit 320–430 px widths without page-level horizontal scrolling and shall respect safe-area insets.
  Rationale: The primary device is a phone in one hand.
  Fit: 320 px and 390 px screenshots show no clipped text or horizontal scroll; padding uses `env(safe-area-inset-*)`.

- `DESIGN-ACCESSIBILITY` — Provide focus, selection, and reduced-motion baselines.
  MarkIt shall provide a visible focus ring, a legible selection colour, and a reduced-motion baseline.
  Rationale: A reading app must remain usable with a keyboard or assistive settings.
  Fit: `:focus-visible` is defined; `::selection` uses the selection token; `prefers-reduced-motion` disables transitions and smooth scrolling.
