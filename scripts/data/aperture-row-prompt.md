# APERTURE ROW: vintage camera shop with a top-down rotating lens-ring hero

Build a single-file, fully responsive, **highly interactive** landing page for an invented vintage camera shop in Berlin, **"APERTURE ROW"**.

The hero is a **straight-down (top-down) view of a gigantic black lens ring**. Its centre is far below the screen, so only its top arc is visible. Six vintage cameras sit on the arc, each with its own scattered accessories, and the ring turns to bring the next camera in from the right while the previous one leaves to the left.

Under the hero come four parts:

- **The Bench:** a servicing section with an animated 9-blade aperture iris and count-up stats.
- **The Catalog:** three columns of cameras.
- **Visit:** a booking form.
- **A footer** with a giant wordmark.

Clicking a camera opens a **right-side detail drawer** with specs, condition, kit options, a warranty toggle, sample photos and add-to-cart. The cart has a fly-in animation, a camera flash, a toast and a drop-down.

Everything is light enough for 120 fps: the ring is drawn on canvas, only its visible arc, and only when it turns.

## Global

- Fonts: Barlow Condensed 500/600/700, Barlow Semi Condensed 500/600, Inter 400/500/600.
- Tokens: `--bg: #0b0c0e`, `--ink: #eef0f3`, `--mute: #8d929b`, `--line: rgba(255,255,255,.1)`, `--blue: #3d7bff`, `--blue2: #7aa4ff`, `--card: #121317`.
- Easings: `--out: cubic-bezier(.16,1,.3,1)`, `--io: cubic-bezier(.77,0,.18,1)`, `--spring: cubic-bezier(.34,1.56,.64,1)`.
- Static grain overlay at opacity .05. Hidden scrollbar.

## Assets

Load Higgsfield PNG cutouts through:
`https://images.higgs.ai/?default=1&output=webp&url=<encodeURIComponent(png)>&w=<width>&q=85`

PNG base: `https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_<id>.png`

Cameras (top-down): Ranger `20261123_063459_193f84da-199e-41b5-8799-928ad67fd4e7`, Okta `20261123_063501_0cebf6fd-58cd-4cff-83c8-ecaa026bc315`, Norda `20261123_063500_3aaf0fbc-be7e-4aaa-b9e3-c05576fca584`, Pip 90 `20261123_063501_5bb9fba1-e90d-42a3-86de-f3781bf93890`, Kino 8 `20261123_063500_febed648-3445-48b8-8a77-95ed640de074`, Falta `20261123_063459_46765ae9-cef1-4d57-be66-cf4874b98c88`.

Accessories: HALIDE 400, SILVR 100, AR cap, negative strip, LUXO meter, cable release, PANORA 160, chrome filter — IDs as in Motionsites source sheet.

## Cameras (data)

1. Ranger 35 — Rangefinder · 1966 · f/2 · 890 €
2. Okta 6×6 — TLR · 1958 · f/3.5 · 1,150 €
3. Norda SLR — 1974 · f/1.8 · 640 €
4. Pip 90 — Compact · 1994 · f/3.5 · 280 €
5. Kino 8 — Super 8 · 1971 · f/1.8 · 420 €
6. Falta 6×9 — Folding · 1953 · f/4.5 · 560 €

Each has chips, six specs, condition, sample shots, and accessories with offsets. Extra catalog rows: Tomo Half, Brio 35, Velo 400, Luma 6×7.

## Hero ring

Pinned scroll hero: gigantic top-down lens ring canvas (knurl, ticks, engraved rim text, blue aperture scale), six cameras on the arc with spring accessories, scroll/drag/wheel to turn, swap animation for title/copy, drawer on buy.

## Sections

Header (aperture logo rotates with ring), Bench (9-blade iris + stats), Catalog (3 columns), Visit (booking form), footer giant wordmark. Detail drawer with kit/warranty/cart fly-in + flash.

Live preview in Vault: `/kits/aperture-row/index.html`
Credit: Motionsites AI (Viktor Oddy) · personal Owned recreation.
