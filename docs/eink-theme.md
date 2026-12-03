# An E-ink theme: research and plan

Written 2026-12-03, for discussion, and **built the same day** (see "Storage and settings" → E-ink in
docs/implementation-notes.md for what was done; the decisions are below). The rest is the plan as written.

**Decided (the user, 2026-12-03):**
- light only;
- #555 for secondary text, knowing the fast modes make it black;
- the calendar as dots, not greys;
- right answers and the rest to my judgement: Flashcards' right pick is inverted, Listen's has a
  solid edge (it was made deliberately not to look like a button).

The Boox is an old one, about 10", and still in a box; browser age isn't to hold this up ("if anything
doesn't work for me we can cleanup later"). The user asked: "investigate how you'd
make your best version of a b&w e-ink theme". It would be a sixth theme, picked by hand in
Settings → Display → Theme, and tested on an old Boox.

## How e-ink differs from the screens the themes were made for

- **It's slow, and it leaves ghosts.** A redraw takes 100 ms to over 400 ms. Anything that changes
  bit by bit (a fade, a slide, a pulse, smooth scrolling) is drawn as a run of partial refreshes,
  and each one leaves a faint trace of the last. Motion is the worst thing a page can do here.
- **It has few greys, and in its fast modes almost none.** A Carta panel shows 16 levels of grey,
  and only in the slow, high-quality refresh mode. Boox's faster modes (Balanced, Fast, Ultrafast,
  set per app in its E-ink Center or the side menu) dither greys into dots, or round them to black
  or white. A light wash (our 8–26% tints) disappears, and a mid-grey turns into speckle. A theme
  that's right in HD mode can lose half its meaning in Fast mode.
- **It has no colour,** so red and green are both mid-grey. Anything told apart only by colour is lost.
- **Hairlines and thin type break up.** A 1px line at Boox densities (about 226–300 ppi) is faint,
  and anti-aliased edges are grey, which is the thing that dithers.
- **Big changes flash.** Inverting a large area (white to black) forces a heavier refresh. A small
  inverted button is fine; a full-screen swap of black and white isn't.

## What the standards offer, and why we can't rely on them

- `@media (monochrome)` and `(update: slow)` are meant to describe exactly this kind of screen
  (Media Queries 3 and 4). Boox devices are ordinary Android tablets running Chrome or a WebView,
  though, and they report a colour screen that updates fast. So the theme is chosen by hand, as
  you've decided. The queries could still switch it on for a device that does report itself, but
  that's a nicety for later.
- **WCAG 2.2** gives the useful rules:
  - 1.4.1: don't show meaning by colour alone;
  - 1.4.3: text contrast;
  - 1.4.11: contrast for controls and graphics.

  This theme meets all three by construction: black on white is 21:1.
- **`prefers-reduced-motion`** is already honoured by the app (styles.css:115, app.js:1018), and the
  E-ink theme can join that path instead of building its own.

## The design: two inks and a small vocabulary of states

**The palette.** Every token on `:root[data-theme="eink"]`:

- **Black (#000)** for ink, borders, controls, the accent, and good, hard, again and easy.
- **White (#fff)** for the page, the panels and the card backs.
- **One grey, #555, for secondary text only (`--muted`).** In HD mode it reads as a softer
  black; in Fast mode it rounds to black, which loses nothing.
- No washes (`--accent-soft`, `--hover` and `--press` are transparent), no shadows, no
  translucent top bar and no blur.

With only black and white, what used to be told apart by hue is told apart by **shape**. The
same few states would be used everywhere:

| Meaning | Today (by colour) | E-ink |
|---|---|---|
| Right, on, current, chosen | green, or the accent | **Inverted**: black fill, white text, plus ✓ where it's an answer |
| Wrong | red | White, **3px dashed** black border, ✗ |
| Being read aloud, just tapped | an accent wash behind the word | **3px underline** (no background, so little refreshes) |
| Off, disabled, the other answers after one is picked | opacity .35–.45 | Full ink, a **1px dotted** border; dimmed text in #555 |
| Pulsing Next | an animated glow | **3px solid** border and bold, not moving |
| Playing (a speaker's waves) | animated waves | The speaker button **inverted** while it plays |

Borders on controls become 2px, not 1px, so they survive the panel.

**A scale (not yet, learning, young, solid)** uses fill density, never hue:

- empty, with a 1px border;
- a 2px dashed border;
- a 3px solid border;
- solid black (inverted).

That's for the Alphabet tiles, where the letter must stay readable, so nothing is drawn behind it.
For bars (Flashcards by strength, Vocabulary's bands), the same four steps are white, dotted,
diagonal hatching and black. Hatching is a `repeating-linear-gradient` of hard-edged black lines at
about 4px pitch. It's crisp black and white, so it doesn't dither.

## What changes where

Below is an inventory of every place the app shows meaning by colour or relies on motion or a
grey, from a read of styles.css and app.js.

**Answers: right and wrong**
- Pills: `.learn-pill.correct/.wrong` (styles.css:1493–1502) are filled green and red with no
  mark. They get ✓ and ✗, as Spelling's pills already have (3740–3741).
- Type answers: `.type-field.right/.wrong` (1545–1568).
- Spelling: type box, tiles and marks (3759–3786). These already have ✓ and ✗ and only need the
  border styles.
- Write: `.write-feedback.good/.bad` (1868). The message text says which, so these just become black.
- Phrases and Vocabulary cards: `.ps-yes/.ps-no` (2486–2496) are tinted with an edge. They become
  inverted, or white with a dashed edge.
- Grade buttons (3197–3200) and the danger buttons are fine as black: their labels say which.

**Progress (2026-12-01's page): the most colour-heavy part of the app**
- Flashcards by strength: `.pg-stack` and `.pg-s0–3` (3611–3618). This becomes the hatched scale,
  and the counts inside stay legible on white or black (`--on-accent` is white).
- Alphabet tiles: `.pg-tiles .pg-s1–3` (3648–3650). This becomes the border scale.
- The answers' dots: `.pg-dots i.x` (3629). These become filled (right) or hollow (wrong) circles.
- The 12-week calendar: `.pg-l0–4` (3596–3600). Five levels of green become five greys (#fff,
  #ccc, #888, #444, #000). That reads in HD mode and dithers in Fast mode. I'd accept that for a
  glance-at chart; the alternative is dots of five sizes.
- "Where the time went": `.pg-mix` (app.js:12052), a bar of six coloured parts. Six greys can't
  be told apart, so this theme hides the bar and keeps the key list with its numbers, which says
  the same.
- Tones: their bars, the tone table and the key. These are already safe: every tone has its curve
  and its name beside the colour. They all become black.

**Elsewhere**
- Vocabulary's band bars: `.vocab-bar-yes/-no` (2394–2395). These become black and hatched.
- Time's day and night: the `--period` tint (2733–2737). Night gets hatching, day stays white.
- Reading aloud: `.rw.speaking`, `.ctx-w.speaking`, `.pop-reading` and `.pop-hit` (2241, 2306–2322,
  2924). These become the underline. The highlight moves word by word during a story, so it needs
  to be the cheapest change there is. An underline repaints a thin strip, not a box.

**Write (the canvas, app.js:3565–3625)**
- The letter to trace is a 30% grey fill. It becomes a 1.5px black outline (`strokeText`), so it
  survives Fast mode.
- The missed parts are drawn in red (224, 68, 58), and the start dot in green (#3c9d61). Both are
  hard-coded, which is against the token rule anyway. Missed parts become a 50% checkerboard of
  black pixels, which reads as "grey" against your solid line in any mode. The start dot becomes a
  hollow ring.
- Your line, in the accent, becomes black. Thicker by a step, perhaps.
- Pen latency is a separate matter: see the last section.

**Pictures**
- The letter and card pictures get the die-cut ink edge on dark themes, and none on Light
  (styles.css:1949–1955). The E-ink theme gets Light's treatment, plus
  `filter: grayscale(1) contrast(1.15)`, so the panel's own greyscale conversion doesn't turn
  pale colours to nothing.

**Motion: all of it off**
- The `prefers-reduced-motion` block (styles.css:118) applies to `:root[data-theme="eink"]` too.
  It already zeroes every animation and transition but keeps `transitionend` firing.
- In JavaScript, `REDUCED_MOTION` (app.js:1018) and the two swipe handlers' `still` (13593, 13661)
  become one helper, "reduced motion or E-ink". That means no smooth scrolling and no animated
  swipe follow.
- The blur on the top bar and the modal backdrop (197, 392) goes.
- The dim backdrop behind a dialog becomes plain white: a 60% black overlay is a dither field.
  The dialog itself gets a 2px border, so its edge is clear.

**Type**
- Noto Sans Thai and Noto Looped Thai ship as Regular and Bold only (styles.css:132–156), so there's
  no 500 weight to nudge up to. Boox's per-app "embolden" setting does this better than CSS can, so
  I'd try that first. The CSS fallback is a hairline `-webkit-text-stroke` (about 0.2px) in this
  theme only.

## Wiring it in (small)

1. A token block, `:root[data-theme="eink"]`, beside the others (styles.css:3–106).
2. The overrides above, every rule scoped to `:root[data-theme="eink"]`, kept together in one
   commented section at the end of styles.css, so the theme is in one place. I estimate 80–120
   lines.
3. `<option value="eink">E-ink (black and white)</option>` at the end of the theme list (it's
   lightest of all), plus "eink e-ink paper kindle boox" in its `data-search` (index.html:480–490).
4. 'eink' in `THEMES` (app.js:4551) and in index.html's first-paint list (index.html:15).
   The setup step reads the select's options itself, so it needs nothing.
5. The motion helper and the Write canvas (about 30 lines of app.js).
6. The theme-color meta already follows `--bg`, so the status bar goes white.

## Risks to check on the Boox before building much

- **The browser's age.** The app uses `color-mix()` (Chrome 111+), `:has()` (105+) and
  `findLast` (97+). On an older Chrome or WebView, the `color-mix()` rules are dropped (washes and
  tints vanish, and some borders with them), and anything calling `findLast` throws. The E-ink theme
  itself would avoid `color-mix()`, but the rest of the app wouldn't. The first thing to learn is
  which Boox it is, its Android version, and the Chrome version (chrome://version), or which
  browser you'll use. Boox devices from about 2019 on have Google Play, so a recent Chrome is
  usually possible.
- **Its width.** A Boox at 1404×1872 is roughly 700–940 CSS pixels wide, depending on its pixel
  ratio. That's between the phones (390–430) and the 1280 screen the layout checks use, a band
  nobody has looked at yet. The 601px breakpoints mean it gets the wide layout.
- **Pen lag in Write.** Boox's fast pen layer works only in its own apps. In a browser, ink
  follows the stylus at the panel's refresh speed, so tracing will lag in HD mode. Fast or
  Ultrafast mode for that app helps; the page can't change it.
- **A full refresh.** Ghosts build up over a session. Some e-reader web apps briefly flash the
  page black then white on a page turn, to force a clean redraw. It could be an option, "Clear
  ghosting on each card", off by default. I'd only add it if the Boox shows the need.

## Questions for us to discuss

1. **Which Boox, and which browser?** This decides how much of the app works at all, before any
   theme.
2. **Does an inverted "right" answer appeal, or a white one with a heavy border?** Inverting is
   the strongest signal but the biggest refresh.
3. **Is the one grey (#555 for secondary text) OK, or should it be strictly black and white?**
   Secondary text would then be told apart by size and position alone.
4. **For the calendar, greys or dots?**
5. **Should it be a light theme only,** or also a white-on-black variant for night? I'd say light
   only: dark e-ink ghosts more, and Boox has its own night mode for the whole device.

## How I'd test it

1. A headless check of every view in the theme at about 700×930 and 940×1250, with screenshots
   converted to 16-level greyscale. That's Boox's HD mode.
2. Screenshots posterised to two levels, which is roughly Boox's Fast mode. Anything that still
   carries a meaning in the two-level version is safe.
3. You, on the Boox, in HD mode and then in Fast mode.
