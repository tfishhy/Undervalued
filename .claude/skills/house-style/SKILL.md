---
name: house-style
description: The owner's UI style, used across their projects (Undervalued, mosh, their portfolio). Use whenever building, restyling or reviewing any page, app screen or component for them, even if they only say "make it look good" or "use my style".
---

# House style

Editorial and quiet, after hesh.ca and mllr.ca: a newspaper grid more than an
app. Lots of paper, hard black rules, one calm accent, and big lowercase
headlines that pair a thin word with a heavy one. Reference implementations:
`tfishhy/undervalued` (frontend/src/styles.css) and `tfishhy/moshed`
(src/styles.css).

## What they like, and what they've turned down

- Liked: cool grey background, near-black ink, a **relaxed monotone blue** accent.
- Turned down: orange accents, warmed or cream backgrounds, money green + brass.
  Don't go back to those.
- They want it to look like a real product, and to be **simple and easy to
  understand**: plain words, labels that say what a thing is, a short "how it
  works", keys that explain any symbol.
- They like good, smooth UI animation that never gets in the way.

## Tokens

```css
--paper: #eef0f2;  --paper-2: #e2e5e9;  --paper-3: #f6f7f8;
--ink: #0f1115;    --ink-2: rgba(15,17,21,.72);  --muted: rgba(15,17,21,.56);
--faint: rgba(15,17,21,.34);  --hair: rgba(15,17,21,.12);  --rule: 1.5px solid var(--ink);
--accent: #6f8fbd;  --accent-ink: #3d5f8f;  --accent-soft: #cdd9e9;
--night: #0e121a;   --night-ink: #eef1f6;          /* dark bands, buttons */
--up: #17804a;  --down: #cf3434;                   /* only for data that needs it */
```

## Type

- **Archivo Variable** with the width axis (`@fontsource-variable/archivo/wdth.css`),
  **Geist Mono** (`@fontsource-variable/geist-mono`) for numbers, codes and data.
- Headlines: lowercase, a thin word then a heavy one, e.g.
  `what reddit's <b>watching</b>`. Weight ~230 against ~850, letter-spacing
  -0.045em, line-height ~0.92, clamp(44px, 7.4vw, 112px) for the page title.
- Eyebrows / labels / buttons: 11–12px UPPERCASE, `font-stretch: 125%`,
  letter-spacing 0.14–0.16em, muted colour (accent-ink for the one that matters).
- Body 15px, ledes 16–19px in `--ink-2`, max ~54ch, written in lowercase-friendly
  plain English.

## Shapes and parts

- **No rounded corners, no drop shadows, no gradients.** Squares everywhere.
- Rules: a 1.5px ink rule under the top bar and around key frames; 1px `--hair`
  between rows. Hairline-row tables/lists on a `--cols` grid.
- Square bullets (6–7px) before nav links and small action words; on hover the
  square turns 45°. Selected = accent square.
- Buttons: solid ink, uppercase wide label, 40px tall; hover goes `--accent-ink`.
  Ghost button = 1.5px inset ink outline.
- Corner marks (viewfinder brackets) on feature panels and media frames.
- Numbered things use mono `01 02 03`; steps strips have three columns split by
  hairlines.
- A dark `--night` band for one hero feature per page and for the footer, with a
  huge thin+heavy wordmark.
- Meters are three small squares (accent when lit). Sliders: 2px track filling
  in accent-ink, square ink thumb that rotates on drag.
- Top bar: sticky, translucent paper with blur, wordmark `thin<b>heavy</b>` on
  the left.

## Motion

- Only when `prefers-reduced-motion` isn't set (add an `html.motion` class), and
  a reduced-motion rule that switches everything off.
- Headline words rise out of a mask, staggered ~70ms. Sections and rows fade up
  ~14px as they scroll in, staggered ~45ms, with an IntersectionObserver plus a
  scroll fallback so nothing is ever left hidden.
- Ease `cubic-bezier(0.22, 1, 0.36, 1)`; 160–320ms for UI, up to ~900ms for
  entrances. Count numbers up, slide the active-nav bar, FLIP reordering lists,
  view transitions between pages. Press feedback `scale(.96–.97)`.

## Writing

- Plain words over jargon ("Trending", "Overlooked", "Deep dives",
  "Volume vs usual", "Company value"). Explain every symbol with a small key.
- Short, specific, friendly. Empty states say what will appear and when.
