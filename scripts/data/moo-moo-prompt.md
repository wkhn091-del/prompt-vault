# Moo-Moo Oat Milk — superdetailed recreation prompt

Give me the superdetailed exact prompt to recreate this page exactly as it is, including the correct asset URL, all elements, animations, and fonts.

Build a single self-contained HTML page for a fictional oat-milk brand called MOO-MOO. It has two sections: (1) a colourful hero with a typed rainbow load intro, a real-time 3D gable-top milk carton rendered with Three.js and a flavour carousel that swings giant illustration panels around a huge invisible wheel; (2) a pinned scroll story on a cream panel with a curved top edge, where a headline, four feature cards and a final rainbow word sweep past on a second giant turning ring while the carton spins and opens with a straw and bubbles. The motion is ported 1:1 from a premium drink-brand site: GSAP 3 + ScrollTrigger with scrubbed timelines, Lenis smooth scroll, elastic springs everywhere. Everything below must match exactly.

---

## 1. Libraries (load in this order)

| Library | URL | Notes |
|---|---|---|
| GSAP 3.12.5 | https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js | global `gsap` |
| ScrollTrigger 3.12.5 | https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/ScrollTrigger.min.js | register with `gsap.registerPlugin(ScrollTrigger)` |
| Lenis 1.1.13 | https://cdn.jsdelivr.net/npm/lenis@1.1.13/dist/lenis.min.js | UMD global `Lenis`; drive it manually from the GSAP ticker (its autoRaf is unreliable) |
| Three.js 0.160.0 | https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js | ES module via an import map (`three`, and `three/addons/` → `https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/`) |
| RoomEnvironment | three/addons/environments/RoomEnvironment.js | used as the PMREM environment map |

The page script is a `type="module"` script that imports `three` and `RoomEnvironment`; GSAP/ScrollTrigger/Lenis are plain globals loaded before it.

## 2. Fonts

| Role | Family | Weight | Source |
|---|---|---|---|
| All UI, headlines, intro letters | Inter Tight (variable) | 100-900 range; used at 300 (display), 400 (UI) | Google Fonts, latin subset woff2: `https://fonts.googleapis.com/css2?family=Inter+Tight:wght@300;400;500` (in the standalone file the woff2 is base64-embedded as one `@font-face` with `font-weight:100 900`) |
| Wordmark "MOO-MOO" | Baloo 2 | 800 | Google Fonts latin woff2 `https://fonts.googleapis.com/css2?family=Baloo+2:wght@800` (base64-embedded in the standalone) |

Both `@font-face` rules use `font-display:swap`. The intro animation starts only after `document.fonts.ready` resolves.

## 3. Assets (direct Higgsfield result links — use exactly these, never re-host)

All images are loaded through the Higgsfield image proxy: `https://images.higgs.ai/?default=1&output=webp&url=<URL-encoded result URL>&w=<width>&q=90`. The proxy sends `Access-Control-Allow-Origin: *`, so the label sheet works as a WebGL texture with `crossOrigin='anonymous'`.

| Asset | Result URL | Width requested | Use |
|---|---|---|---|
| Carton label sheet (4 flavour fronts in one row, 3840x2160, 16:9) | https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261128_094739_47ee9cf8-fcc4-402d-8c88-3b54d8974f45.png | 3840 | WebGL texture for the carton front/back. Panel i (0-3) = Oat Original, Vanilla, Chocolate, Barista; each panel is exactly 1/4 of the width: big navy "MOO- / MOO" wordmark, a colour band with the flavour name, a coloured cloud with a white cow, oat doodles, "OAT MILK 1 L" |
| Art sheet — Oat Original (transparent, 2048x1365, 3:2) | https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261128_094750_a84bfc6b-f01b-410a-85f8-3c966c625801.png | 2048 | Left cluster: tall golden oat stalks + sunflower; right cluster: cream cow-shaped cloud, big sunflower, sky-blue hill |
| Art sheet — Vanilla | https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261128_094754_2e6ec8e3-d94e-4b77-bd4d-61281f161d52.png | 2048 | Left: cream vanilla orchids + dark pods; right: smiling orange sun, white cloud, steel-blue hill, flowers |
| Art sheet — Chocolate | https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261128_094759_82cf29f3-9ae8-48cb-9d17-e69dba82eb0d.png | 2048 | Left: split orange cocoa pod, leaves, pink flower; right: navy crescent moon, yellow stars, chocolate-chip cookie, sky-blue hill |
| Art sheet — Barista | https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261128_094802_a4a8a4cd-fe3a-45f3-8aaa-7923dd61e3d8.png | 2048 | Left: coffee branch with red cherries, beans, yellow sun; right: white latte cup with heart foam and steam, cloud, orange hill |

Each art sheet has a transparent middle 24%; the page shows its left half and right half as two separate panels (CSS background-position crops of the same image — never slice the file).

## 4. Head and tokens

- `<title>Moo-Moo Oat Milk</title>`, `<meta name="viewport" content="width=device-width, initial-scale=1">`, an empty favicon `<link rel="icon" href="data:,">`, `<html lang="en">`.
- A visually hidden `<h1>` "Moo-Moo oat milk".
- Colour tokens on `:root`: ink `#1E2A3A`, cream `#F7FAFF`, rainbow palette `--c1 #FD855C` (orange), `--c2 #5B93BA` (steel blue), `--c3 #E0607A` (raspberry), `--c4 #F4B6CF` (pink), `--c5 #82C4EC` (sky), `--c6 #F6D867` (yellow). Gutter `--gut: clamp(16px, 2.1vw, 40px)`.
- Per-flavour tokens set by `body[data-flavour="0…3"]`:

| data-flavour | Flavour | --hero (page background) | --deep (card band + icon colour) | Pill colour | Pill shadow | Side-band colour on the carton |
|---|---|---|---|---|---|---|
| 0 | Oat Original | #FBE3A0 butter | #5B93BA | #1E2A3A | #0e1622 | #FBE3A0 |
| 1 | Vanilla | #FBD3B8 peach | #F07A4F | #E8693E | #1E2A3A | #FBD3B8 |
| 2 | Chocolate | #D9B49A latte | #8A5A44 | #6B4330 | #1E2A3A | #D9B49A |
| 3 | Barista | #BFDDF2 sky | #2E5E86 | #2E5E86 | #1E2A3A | #BFDDF2 |

- Body: Inter Tight, colour ink, background cream, `overflow-x:hidden`, antialiased. Body starts with class `locked` (`overflow:hidden`) until the hero entrance ends. `history.scrollRestoration='manual'`, `scrollTo(0,0)` on load.

## 5. DOM and desktop layout (measurements at 1440x900)

### 5.1 Intro overlay `#intro`
- Fixed full-screen, z-index 9, cream background, flex-centred, overflow hidden.
- Centre text block `.rainbow.rainbowDebut`: three lines "POURED" / "FROM OAT" / "FIELDS" (written "Poured", "from oat", "fields", `text-transform:uppercase`), Inter Tight 300, `font-size: clamp(58px, 11.6vw, 224px)` (167 px at 1440), `line-height:.9`, `letter-spacing:-.035em`, each line `display:block; white-space:nowrap`. Every character is wrapped in a `span.lettre` (spaces become a non-breaking space), `display:inline-block; transform:scale(.8)` and initially coloured cream (so invisible on the cream background).
- Side tags `.sideTags`: two words "OAT" (left) and "MILK" (right) in a flex row `justify-content:space-between`, absolutely placed at `top:54%`, width `100% − 2×gutter`, centred; `font-size: clamp(14px,1.3vw,25px)`, weight 400, uppercase, `letter-spacing:.02em`; each span has `padding:0 6vw` and starts `visibility:hidden; opacity:0; translateY(100%)`.
- Sparkles `.innerEtoiles`: 12 absolutely positioned items (`width: clamp(16px,1.6vw,30px)`, opacity 0). Every third one (index 0, 3, 6, 9) is a four-point star (SVG path `M20 0 C22 14 26 18 40 20 C26 22 22 26 20 40 C18 26 14 22 0 20 C14 18 18 14 20 0Z` in viewBox 0 0 40 40, filled ink); the others are outline bubbles (circle r 18 in a 40 viewBox, ink stroke 2.4, no fill).

### 5.2 Wipe layer `#wipe`
Fixed full-screen, z-index 10, pointer-events none. Holds the 11 flood circles (section 7.1).

### 5.3 Header `.header`
Fixed, full width, z-index 8, pointer-events none (children re-enable them). Starts at `yPercent:-100`.
- Left `.gauche`: wordmark link "MOO-MOO" in Baloo 2 800, `font-size: clamp(30px,3.1vw,60px)` (45 px), line-height 1, ink; at `left: gutter`, `top: clamp(22px,2.4vw,46px)`.
- Right `.droite`: at `right: gutter`, `top: gutter`, a row with 10 px gap of two white pill links "Flavours" (→ #top) and "Our oats" (→ #story): white background, `border-radius:2em`, `height: clamp(44px,3.3vw,63px)`, `padding:0 1.25em`, `font-size: clamp(15px,1.1vw,21px)`, weight 400, hover lifts 2 px with `transition: transform .3s cubic-bezier(.65,0,.09,1.38)`.

### 5.4 Hero `.homeFond` > `.part1`
- `.homeFond`: background `var(--hero)` with `transition: background-color .3s .3s` (0.3 s fade, 0.3 s delay — the colour changes as the wheel swings), `overflow:clip`, contains both sections.
- `.part1`: `height:400vh` (the hero is a 300 vh scroll scene).
- **Wheel `.wheel.lotties`**: `position:fixed; top:0; left: calc(50% − 320vw); width:640vw; height:640vw; border-radius:50%`; z-index 1. It holds 8 `.step` children (absolute, inset 0), step i rotated `rotate(45i deg)`; step i shows flavour `i % 4`. Each step contains `.stepChild`: absolute, `top:0; left:50%; translateX(-50%)`, `100vw × 100vh`, flex row of two halves `.half.g` and `.half.d` (each `flex:0 0 50%`, full height). `.half.g` transform-origin `0 100%` (bottom-left), `.half.d` `100% 100%` (bottom-right). Inside each half is `.art` (absolute, inset 0) with the flavour's art sheet as `background-image`, `background-repeat:no-repeat`, `background-size: max(100vw, 150vh) auto`; left half `background-position: 0 100%`, right half `100% 100%` (so the two halves show the left and right clusters, anchored to the bottom). For step 0 only, each `.art` is wrapped in `.introG` / `.introD` (absolute inset 0) used by the entrance. The rotation centre of the wheel is 320vw below the top of the screen, so only the step at the top is visible; rotating the wheel by −45° swings the next flavour's panels in from the right in a big arc.
- Idle loop on the active step (`.step.playing`, desktop non-touch only): left art `swayG` 4.2 s ease-in-out infinite, right art `swayD` 4.6 s — keyframes 0/100 % `rotate(0) scale(1)`, 50 % `rotate(±1.6deg) scale(1.015)` (left +, right −), pivoting on the bottom outer corner.
- **3D canvas holder `.mainCanvas`**: `position:fixed; left:50%; bottom:0; height:100%`; flex-centred; z-index 3; pointer-events none. GSAP sets `xPercent:-50`. It contains the WebGL canvas (square, see section 6) and an absolutely positioned full-size SVG `.bulles` for the opening bubbles (circles: no fill, ink stroke 1.6, start opacity 0).
- **Slider navigation `.sliderNav`**: fixed inset 0, z-index 4, pointer-events none.
  - `.arrows` (layout change vs. the reference: stacked vertically at the right edge): `right: gutter; top: calc(gutter + clamp(70px,6.6vw,120px))`, flex column, gap `clamp(12px,1.1vw,20px)`; contains `.heroNext` (→) above `.heroPrev` (←). Each `.btnRond` is a white circle `clamp(55px,4.96vw,95px)` (71 px), centred icon at 30 % width: a 24×24 stroke arrow (stroke #1E2A3A, width 2.2, round caps) — next: `M4 12h15M13 6l6 6-6 6`, prev: `M20 12H5M11 6l-6 6 6 6`. Hover `scale(1.08)` with `transform .35s cubic-bezier(.65,0,.09,1.38)`. Starts at `xPercent:140` (off-screen right).
  - `.pillWrap`: absolute, `left:50%; bottom: clamp(20px,3.3vh,30px)`, GSAP `xPercent:-50`, starts `yPercent:260` (hidden). Contains `a.btnOmbre` → #story: `font-size: clamp(17px,1.62vw,31px)` (23 px), `line-height:2.4`, nowrap. Inner span: flavour pill colour background, white text, `border:1px solid #0e1622`, `border-radius:2em`, `padding:0 1.3em`. A drop "shadow" is an `::after` pill in `var(--sh)` offset `translateY(.15em)` behind it (z-index −1); hover pushes the face down `.15em` (`transition: transform .1s`). Text starts "Oat Original".

### 5.5 Story `.sectionCercle#story` (directly after `.part1`)
- `height:100vh; overflow:hidden; position:relative`.
- Cream panel: `::before` absolute, `top: calc(6vw + 30px)`, full width, height `calc(100% − 6vw − 30px)`, background cream.
- **Arc `.arc`** (the curved top edge): an SVG at `top:30px`, full width, `height: calc(6vw + 1px)`, viewBox `0 0 1440 87`, `preserveAspectRatio="none"`, path `M0 87 C 360 -29 1080 -29 1440 87 Z` filled cream (a convex dome). `transform-origin: 0 100%`, starts `scaleY(0)`.
- **Ring `.ring.innerCercleCartes`**: absolute, `top:0; left: calc(50% − 320vw)`, `640vw × 640vw`, `border-radius:50%`. Six `.cercle` children (absolute, inset 0) rotated 0°, 25°, 50°, 75°, 100° and 130°. Each holds one `.etape`: absolute, `top:0; left:50%; translateX(-50%)`, `100vw × 100vh`, flex-centred.
  1. `.etapeText` (padding-bottom 22vh): `<h2>` "Moo-Moo? Oat milk?<br>What is all the fuss?" uppercase, Inter Tight 300, `font-size: clamp(32px,5.62vw,108px)` (81 px), `line-height:.98`, `letter-spacing:-.02em`, centred; then `<p>` "(creamy, no cows involved)" with `margin-top:44px`, `font-size: clamp(16px,1.45vw,28px)`, weight 300.
  2.–5. `.etapeBenefice` (padding-bottom 16vh) each with a card `.data`: width `max(336px, 23vw)`, centred text. Top band `.haut`: background `var(--deep)`, white, uppercase, weight 300, `font-size: clamp(18px,1.62vw,31px)`, `line-height:2.8`, `border-radius:.75em`, `transition: background-color .3s`. Body `.bas`: white, `aspect-ratio:.95`, `border-radius:.9em`, `margin-top:4px`, relative; paragraph `padding: 24px 13% 0`, `font-size: clamp(15px,1.15vw,22px)`, `line-height:1.3`, weight 400; icon SVG absolute at `left:50%; top:60%`, centred, size `min(12vw, 200px)`, viewBox 0 0 200 200, drawn in `var(--deep)`.
  6. `.etapeSpe` (column, `padding-bottom:42vh` so the word sits above the raised carton and its straw): a rainbow word "OAT SO" / "GOOD." in Inter Tight 300, `font-size: clamp(54px,10.4vw,200px)`, line-height .9, centred, each character coloured in the repeating order c1, c2, c3, c4, c5, c6; plus `.allBulles`, an SVG (viewBox 0 0 1400 600, preserveAspectRatio none) absolutely placed `left:1vw; top:52%; width:98vw; height:60vh`, starting `translate(20%, −50%)`, holding 12 outline circles.

## 6. The 3D carton (Three.js, built in code — no model file)

Renderer and camera (same rig as the reference):
- Canvas square side `size = W ≥ 650 ? clamp(650, 900, W/2) : 0.9·W` (720 px at 1440). `margin = (H − size)/2`.
- `WebGLRenderer({antialias:true, alpha:true})`, pixel ratio `min(devicePixelRatio, 2)`, `ACESFilmicToneMapping`, exposure 1, `outputColorSpace = SRGBColorSpace`.
- `PerspectiveCamera(40, 1, 1, 200)`, `z = 84` (70 below 650 px wide, where `y = 0.6`).
- Environment: `PMREMGenerator.fromScene(new RoomEnvironment(), 0.04).texture` as `scene.environment`; `AmbientLight(0xffffff, 0.45)`; `DirectionalLight(0xffffff, 0.6)` at (−30, 40, 60).
- Hierarchy: `scene → group (scroll + entrance rotations) → groupMouse (mouse follow) → carton (flavour spin, opening)`. Rendered every GSAP tick.

Geometry:
- Body: `BoxGeometry(14, 34, 14)` centred at y = −4, materials in Three's face order `[side, side, white, white, front label, front label]`.
- Paper material: `MeshStandardMaterial({color:0xf6f8fb, roughness:.62, metalness:0, envMapIntensity:.9})`.
- Label textures: one `TextureLoader` (`crossOrigin anonymous`) load of the label sheet (sRGB, max anisotropy), cloned four times with the described `repeat` and `offset`.
- Side textures: one 256x620 canvas per flavour: fill #f6f8fb, a band in the flavour band colour, navy "OAT MILK", and navy "Shake well · 1 L".
- Gable roof, top fin, cap, and straw exactly as described in the page spec.

## 7. Motion — exact timings

### 7.1 Load intro
- 0.80 + 0.07·i: each intro letter scales `.8 → 1`, 0.6 s, `elastic.out(2, 0.5)` and cycles orange → steel blue → raspberry → pink → sky → yellow → ink every 70 ms.
- 1.70: side tags animate in with `autoAlpha 0 → 1`, `y 100% → 0`, 1 s, `elastic.out(0.8, 0.35)`.
- 2.00 + 0.1·k: 12 sparkles spring from random positions, 1.5 s, `elastic.out(0.8, 0.35)`.
- 3.40: 11 wipe blobs in `var(--hero)` scale `0 → 1`, 0.55 s, `power3.out`, stagger 0.035.
- 4.30: intro hides; hero entrance begins; wipe fades away.

### 7.2 Hero entrance
- `group.rotation` from `(x .3π, y 2π, z .2π)` to 0, 1.1 s, `power2.out`.
- `.mainCanvas` from `y: H` to `0`, 1.1 s, `elastic.out(1, 0.75)`.
- `.introG`, `.introD` from `x -100% / +100%`, `rotation -40deg / +40deg` to 0, 1.2 s, `elastic.out(0.8, 0.75)`.
- `.header`, `.arrows`, `.pillWrap` reveal at 1.1 s with `elastic.out(1.1, 0.75)`.

### 7.3 Mouse follow
On `mousemove`, `gsap.quickTo` drives `groupMouse` position and rotation exactly as specified.

### 7.4 Flavour change `updateCan(dir)`
- Locks clicks for 1 s and rotates the flavour wheel, updates the pill, swaps carton textures, and overshoots the wheel motion with elastic settle.

### 7.5 Autoplay
- After entrance, wait 2 s, switch to the next flavour, wait 1.6 s settle + 2 s, then repeat every 3.6 s.

### 7.6 Scroll part 1 — tumble
- Scrubbed GSAP timeline on `.part1`: carton tumbles, canvas drops lower, art flies off, nav hides after one viewport, and the cream arc draws in.

### 7.7 Scroll part 2 — pinned ring
- Pinned `.sectionCercle` ring rotates through headline → four cards → rainbow finale.
- Carton spins once, cap pops, straw springs up, and bubbles rise from the spout.

### 7.8 Smooth scroll and header
- Lenis on non-touch only, manually driven from the GSAP ticker.
- Wordmark hides on scroll down and returns on scroll up.

## 8. Tablet and mobile

- 601 px and wider uses the desktop scene.
- 600 px and below switches to the reference mobile mode: no tumble, no pinned ring, absolute hero layers, stacked story cards, and simple scrub reveals.
- Touch devices: no Lenis, no mouse follow, no idle sway.
- Reload if window width changes by more than 80 px.

## 9. Reduced motion

`prefers-reduced-motion: reduce`: no intro, no wipe, no autoplay, no Lenis, no sway, no icon loops; header/arrows/pill shown immediately; carton still renders.

## 10. Acceptance checklist

- Intro letters pop in 70 ms apart and flash rainbow colours before settling to ink.
- Carton enters elastically from below while the art wings swing in.
- Mouse follow, flavour switching, autoplay, wheel overshoot, background fade, and pill morph all work.
- Scrolling tumbles the carton, grows the cream dome, pins the ring, spins the carton, opens the straw, and sweeps the final rainbow copy.
- Desktop, tablet, and mobile render with no overlap or horizontal scroll.
