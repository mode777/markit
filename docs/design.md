# Design

## Direction

**A pocket edition, not a feed.** The reference points are a well-set paperback,
a Kindle with the chrome faded out, and a printed essay — not a notes app, a
dashboard, or a documentation site. Paper is warm, ink is dark, rules are
hairlines, and colour is reserved for the one thing the reader did: a highlight.

The interface should feel inevitable: almost nothing on screen, and the little
that is there is exactly where a thumb expects it.

## Type

| Role | Face | Notes |
| --- | --- | --- |
| Reading | **Literata** (self-hosted variable, OFL) | Designed for long-form screens; sturdy at phone sizes |
| Fallback | Iowan Old Style, Charter, Georgia, serif | Keeps the book feel before the font loads |
| Interface | System UI (`-apple-system`, `Segoe UI`, `Roboto`) | Native, invisible, no extra payload |
| Code | System monospace | Small, boxed only by a tint, never a heavy card |

- Body default: **19 px / 1.65**, user-adjustable 17–23 px.
- Measure: 32–36 characters on a 390 px phone. Side padding 22–24 px.
- Headings: same family, weight 600, line-height 1.15–1.25, generous space above,
  little below.
- Paragraph rhythm: 0.85–1 em between blocks; no first-line indents.
- Ragged right. Never justify on a phone. Enable hyphenation only where the
  language is known.
- `text-wrap: pretty` where supported; avoid single-word last lines.
- Links: underlined with a subtle offset, not coloured; the reader should never
  hunt for a hue.
- Blockquotes: a 2 px rule and a slight indent, no italic-by-default, no bubble.
- Code: `0.85em`, tinted background, horizontal scroll, no wrapping of code
  lines unless the user opts in.
- Tables: horizontal scroll with a soft edge fade; never shrink type below 15 px.

## Colour

Two themes plus system. Values are starting tokens, verified for WCAG AA body
text before shipping.

### Paper

```css
--paper:        #f6f2e8;
--paper-raised: #fbf8f0;
--ink:          #211e1a;
--ink-soft:     #5e574c;
--ink-faint:    #8a8274;
--rule:         #ded6c6;
--highlight:    #efdda8;
--selection:    #d8cfba;
--danger:       #8c3b2e;
```

### Night

```css
--paper:        #121211;
--paper-raised: #1a1917;
--ink:          #e9e4d8;
--ink-soft:     #a39c8e;
--ink-faint:    #756f63;
--rule:         #2c2a25;
--highlight:    #4a3d1c;
--selection:    #35312a;
--danger:       #d08a7e;
```

Rules:

- No pure white or pure black.
- The accent is the highlight. Primary buttons use ink on paper, not a brand
  colour.
- Chrome (bars, sheets) uses `paper` with a translucent blur only when content
  scrolls beneath it.
- Shadows are almost absent; separation comes from rules and space. One soft
  shadow is allowed for a floating action bar.

## Space and shape

- Base spacing unit: 4 px. Screen gutters: 20 px (small), 24 px (regular).
- Radii: 0 for paper surfaces and highlights; 10–12 px only for sheets and
  buttons. Highlights are marker strokes, not pills.
- Hairlines: 1 px at `--rule`; never 2 px unless it is a progress indicator.
- Safe areas: every fixed element respects `env(safe-area-inset-*)`.
- Touch targets: 44×44 px minimum, 48 px for primary actions.

## Screens

### Connect

A single quiet column, vertically centred with room to breathe.

```
MarkIt
Read your notes, without the noise.

[ Paste connection string                    ]

A connection string starts with sfconn_v1_.
It stays on this device.

[        Connect        ]
```

- The paste field is a textarea (strings are long), with **Paste** as the
  prominent secondary action where the Clipboard API is available.
- Validation is local and immediate: malformed → inline sentence, not a toast.
- After parse, a small confirmation block shows the vdir name and role before
  the user commits.
- The security note is one sentence, not a modal.

### Library

```
‹  Notes                     ⚙︎
────────────────────────────────
  Essays                  ›
  Journal                 ›
────────────────────────────────
  The Slow Web
  Reading · 12 min · 2d
  On Attention
  Essay · 8 min · 5d
```

- No cards, no thumbnails, no grid. One column of rows with hairline rules.
- Folders first. Case-insensitive alphabetical. No sort control in v1.
- Document rows: title, then one muted metadata line. Metadata appears only when
  known; do not render placeholders.
- Sticky breadcrumb header that compresses to the current folder name.
- Pull to refresh with a thin ink spinner, not a branded animation.
- Settings is a single gear at the top right; everything else lives there.
- Empty and error states are short sentences with one action.

### Reader

```
┌────────────────────────────────┐
│ ‹                               │  ← fades with chrome
│                                │
│   The Slow Web                 │
│                                │
│   We confuse the speed of the  │
│   feed with the speed of       │
│   thought. The page is not     │
│   the problem; the habit is.   │
│                                │
│   ██████████                   │  ← highlight
│                                │
│                          ▓▓▓▓  │  ← 2px progress hairline
└────────────────────────────────┘
```

- The article starts below a 56 px top inset; no visible bar when chrome is
  hidden.
- Tap the middle 60% of the viewport to toggle chrome. Back sits top-left, 48 px
  from the edge, inside the safe area.
- The title comes from the document’s first H1. If the Markdown begins with one,
  it is not repeated.
- Reading progress is a 2 px hairline at the bottom edge, in `ink-faint`, above
  the home indicator. It is the only persistent ornament.
- Reading position restores to the same block, not just the same scroll ratio.
- Content scrolls under the status bar; no separate coloured strip.

### Images (post-v1)

- Images sit in the text column at full width, with no radius, border, or
  shadow; 12 px above and below. Never crop.
- Preserve the intrinsic ratio and reserve the space while loading, so the
  paragraph below does not jump.
- Night theme does not invert or recolour images; it only dims a pure-white
  image slightly if that proves necessary for comfort.
- A failed image leaves a neutral paper block with its alt text in `ink-faint`;
  never a broken-image icon.
- Tapping opens a full-screen viewer on the paper background with pinch zoom
  and a 44 px close target. Closing restores the same scroll position.
- Alt text is always preserved for assistive technology; decorative images use
  empty alt.

### Selection action

When text is selected, the actions dock to the bottom of the visual viewport,
above the iOS browser toolbar and the home indicator. They do not float next to
the selection: iOS draws its own Copy / Look Up menu there, and a page cannot
outrank that native overlay. The visual viewport and safe-area insets keep the
shelf visible as the browser chrome collapses.

```
┌──────────────────────────────┐
│         Highlight   Copy     │
└──────────────────────────────┘
```

- On phones, a full-width shelf with a top hairline, paper-raised background,
  and one upward shadow; on wide screens, a centered floating card near the
  bottom edge.
- A single row of 44 px actions, plus a short hint or error line when needed.
- `Highlight` is the primary; it is hidden for viewer tokens.
- The reader reserves enough bottom space for the shelf, so the last line can
  scroll clear of it.
- Multi-block selection: each block (paragraph, heading, list item, table cell)
  gets its own highlight. No error dialog.
- Overlapping an existing highlight expands and merges it. If the whole
  selection is already highlighted, `Highlight` is disabled with the line “That
  text is already highlighted.”
- After a write, the bar dismisses and the marker settles in with a 120 ms fade.

### Highlight

- Rendered as a marker wash: `background: var(--highlight)`, no radius, padding
  0.04em 0; the line-height is untouched so text never shifts.
- In Night, the wash is dark ochre, not glowing yellow.
- Tap a highlight for a single action: **Remove highlight**. A small anchored
  popover on wide screens; a bottom sheet on phones. Destructive styling, but no
  confirmation dialog for one highlight.
- Highlights inside headings and list items are allowed; inside code, not.

### Settings

Grouped lists with 16 px section labels in `ink-faint`, never boxes.

- **Connection** — vdir name, role, last verified, Reconnect, Disconnect.
- **Reading** — Theme (System / Paper / Night), Text size (− / A / +), Line
  height (Compact / Comfortable / Airy), Typeface (Serif / Sans).
- **About** — version, “Highlights are saved in your Markdown files.”

Changes apply live; there is no Save button.

## Motion

- 120–180 ms, `cubic-bezier(0.2, 0, 0, 1)`.
- Chrome fades and translates 8 px; it does not slide across the page.
- Sheets rise 240 ms with a scrim at 20% ink.
- The highlight appears with opacity only. No bounce, no scale.
- Honour `prefers-reduced-motion`: durations collapse to 0 ms, no transforms.

## Copy

Short, human, specific. No exclamation marks. No “Oops!”.

| Situation | Copy |
| --- | --- |
| Bad string | “That doesn't look like a Stratofold connection string.” |
| Read-only token | “This token can read but not change files.” |
| Conflict | “This note changed on the server. Reload to see the latest.” |
| Offline, cached | “Offline copy” |
| Offline, not cached | “Not downloaded yet. Connect to read this note.” |
| Empty folder | “No Markdown here.” |

## Accessibility

- Body contrast ≥ 7:1 where possible; never below 4.5:1.
- Text scaling to 200% without clipping or horizontal scroll.
- Visible focus ring: 2 px `ink` offset 2 px, only for keyboard navigation.
- Every icon has an accessible name; icon-only buttons are at least 44 px.
- Selection and highlight are not the only carriers of meaning: the remove action
  is also reachable from the highlight’s accessible label.
- Reader supports screen-reader navigation by headings and landmarks.
- Test with VoiceOver on iOS once per milestone.
