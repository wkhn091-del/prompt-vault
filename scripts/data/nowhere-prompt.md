# HERO_PROMPT — "NOWHERE®" · Stay out of the loop (circle lookbook)

Build a single, self-contained HTML file (inline `<style>` + one inline IIFE `<script>`, no frameworks, no build step) for an interactive fashion lookbook: **NOWHERE®**. Nine overhead transparent PNG models stand on a large ellipse around the centred serif title **"Stay out of the loop"**. The ring spins with a critically damped spring; the nearest (bottom) model is the active look.

## Core UX

- Phone-style status bar, decorative QR, vertical Looks pill, Ring/Grid toggle, bottom dock with look name, item pills, Shop this fit.
- Open look → FLIP morph into focus view with numbered shop dots + receipt slip that prints down; size picker and bag.
- Greyscale studio: `#ececec` / `#fff` / `#000` / `#6f6f6f`. Dashed hairline pills.

## Fonts

Embedded woff2 data URIs: Inter Tight 300/400 (+ italic 300), Instrument Serif 400 (title only).

## Assets

CDN: `https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/`  
Wrapper: `https://images.higgs.ai/?default=1&output=webp&url={encodeURIComponent(CDN+file)}&w={w}&q=85`  
Nine CUTS + three 3×3 SHEETS as in Motionsites source.

## Looks (names)

1 Somewhere Else · 2 Dial-Up · 3 Long Walks · 4 Low Battery · 5 No Reply · 6 Analog · 7 Rewind · 8 Out Of Office · 9 Paper Maps — each with 3 shoppable items, foot offsets, tag positions, receipt −10% whole-fit math.

## Ring maths (summary)

Stiffness 95, damping 2√95, 3 Euler substeps; STEP = 2π/9; ellipse rx/ry and front scale as specified; drag/fling/wheel/keyboard; autoplay 5s; reduced motion supported.

Live preview in Vault: `/kits/nowhere/index.html`  
Credit: Motionsites AI (Viktor Oddy) · personal Owned recreation.
