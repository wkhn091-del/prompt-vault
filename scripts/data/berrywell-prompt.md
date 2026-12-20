# Berrywell — split-word smoothie bowl slider (full recreation brief)

Recreate this page exactly as described: a single full-screen product hero for a fictional smoothie-bowl brand called "Berrywell". One giant condensed word is split into two halves ("BERRY" and "BOWL"); a pair of smoothie bowls (one big, one small) sits between the halves — in front of "BERRY" and behind "BOWL". The page is a three-slide product slider: every few seconds the bowls fly out of the top, a new pair of bowls rises in from the bottom, and the whole background crossfades to a new pastel colour. Build it as one HTML file with inline CSS and plain JavaScript (Web Animations API), no frameworks and no libraries.

## Live kit

- Path: `/kits/berrywell/index.html`
- This vault card points at the live kit. Open the live preview for the exact page.

## 1. Assets

| What | URL | How it is used |
|---|---|---|
| Product sheet (6 transparent bowls, 3 columns × 2 rows, 3504 × 2336 source) | https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261127_020356_0c1f1f62-b6fd-48a1-9a0b-ac9d3fa08718.png&w=2600&q=85 | One image for all bowls. Every bowl is a div that shows a crop of this sheet with CSS background-position (never slice the image into files). Top row = big bowls, bottom row = small bowls; column 1 = Ruby (raspberry-acai, deep purple-pink), column 2 = Peach (peach-mango, orange), column 3 = Ube (lavender ube taro). All six are matte off-white ceramic bowls seen from a slight top-down angle, with transparent backgrounds. |

Crop maths: each bowl div shows a 900 × 880 box of the 3504 × 2336 sheet. Use background-size: 389.33% auto (3504 / 900). Background positions (x% = boxLeft / 2604, y% = boxTop / 1456):

| Bowl | Box (left, top) in sheet px | background-position |
|---|---|---|
| big Ruby (s0) | 164, 192 | 6.30% 13.19% |
| big Peach (s1) | 1292, 194 | 49.62% 13.32% |
| big Ube (s2) | 2424, 194 | 93.09% 13.32% |
| small Ruby (s0) | 174, 1274 | 6.68% 87.50% |
| small Peach (s1) | 1288, 1274 | 49.46% 87.50% |
| small Ube (s2) | 2422, 1278 | 93.01% 87.77% |

## 2. Fonts

| Role | Family | Weights | Source |
|---|---|---|---|
| Giant split word | League Gothic | 400 | Google Fonts: https://fonts.googleapis.com/css2?family=League+Gothic&display=swap (self-host the latin woff2, font-display: block) |
| All UI text | Manrope | variable 200–800 (uses 500, 600, 700) | Google Fonts: https://fonts.googleapis.com/css2?family=Manrope:wght@200..800&display=swap (latin woff2, font-display: swap) |
| Logo wordmark | Kaushan Script | 400 | Google Fonts: https://fonts.googleapis.com/css2?family=Kaushan+Script&display=swap (latin woff2, font-display: block) |

Preload League Gothic and Manrope. Body font stack: "Manrope", system-ui, sans-serif. Fallback for the split word: "Arial Narrow", sans-serif.

## 3. Head, tokens and colours

- Title: "Berrywell — Berry Bowl". Viewport meta: width=device-width, initial-scale=1, viewport-fit=cover. html starts with class "pre" (entrance guard).
- Slide colours (stage background, in order): Ruby #C8577A, Peach #E8A07A, Ube #9C84C8.
- Paragraph accent colour per slide: #FFD3DF, #FFF4EA, #F3ECFF.
- All text and the giant word are white #FFFFFF.
- CSS variables on :root: --c (current slide colour, starts #C8577A), --accent (starts #FFD3DF), --ink #fff, --sheet (url of the product sheet), --u and --f (scale units).
- Derived colours use color-mix in srgb for stage glow, user icon, cart glyph, Buy Now text, cart badge.
- Bowl drop shadow: filter drop-shadow(0, 22 units, blur 26 units, rgba(40,10,30,.26)).
- body: margin 0, background var(--c), color white, antialiased, overflow hidden on desktop.

## 4. Scaling system

The design is drawn on a 1440 × 900 frame.
- --u = min(100vw / 1440, 100svh / 900). Every edge-pinned UI size is N × --u.
- --f = --u on desktop. The central stage is an absolutely positioned 1440 × 900-unit box (".frame") centred in the viewport.
- UI blocks (logo, nav, icons, paragraph, product info, price row) are pinned to the viewport edges.
- Font sizes are floored with max(Npx, …) so nothing goes under 11 px; tap targets are at least 24 px.

## 5. DOM (desktop, measured on the 1440 × 900 frame)

main.hero (100vw × 100svh) contains:
1. Background layers A/B with radial glow ::after
2. Logo a.logo with Kaushan Script "Berrywell" + seven white sun-ray strokes
3. Nav: Home, Bowls, Story, Visit, Build — Manrope 500, centred
4. Icons: account + cart (badge "2")
5. Stage: bloom disc + frame with "BERRY" (z1), bowls (z2), "BOWL" (z3)
6. Lower: paragraph, product info (Back, Berry Bowl / Ruby, spec, Vegan/Fresh pills), price row ($14.99, stepper, Buy Now)

Big bowl: left 318f, top 282f, 455f × 445f, rotate(-12deg). Small bowl: left 641f, top 185f, 358f × 350f, rotate(-8deg).

## 6. Phones / tablets / short landscape

Media query: (max-width: 820px), portrait max-aspect-ratio, short landscape. Stacked flex column; frame recentred; lower becomes column/grid. Wheel scrolls the page instead of changing slides.

## 7–9. Motion

WAAPI with sampled decay curves (fill both, 20 ms samples).
Load (~1.6 s): bloom melt → logo/nav → BERRY from left + BOWL from right (decay 5.5) → bowls rise → UI fades.
Slide change: old bowls leave top (~280 ms), new bowls rise (~750 ms, decay 7.5), background crossfade at 470 ms. Cycle Ruby → Peach → Ube.

## 10. Interactions

Autoplay ~3 s (2 s hold after transition). Drag/swipe >40 px steps slides. Wheel steps with quiet-window gating. Quantity 1–9. Buy Now hover scale(1.04).

## 11. Reduced motion

No timeline/autoplay; first slide static; drag/wheel/stepper still work.

## 12. Acceptance

At 1440×900 the layout matches §5. Bowls are two independent layers with only small tilt changes. Load + 3 s slide cycle works. No overflow from 320×568 to 2560×1440.
