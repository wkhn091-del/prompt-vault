# MAREN — Motion Engine Brief (Module A-3) · Tier 1

**Status:** Pending approval  
**Vertical journey motif:** Evening settling over Neve Tzedek — hero at dusk violet → paper-light shop sections → soft dusk return in Lookbook → checkout calm paper.

Accent `#F4B8A2` / primary CTA `#3B2F5C` only on interactive CTAs — never as decorative motion color spray.

---

## 1. Easing & Duration Tokens

| Token | Value | Use |
|---|---|---|
| `--ease-out-expo` | `cubic-bezier(0.16, 1, 0.3, 1)` | Entrances, reveals, drawers |
| `--ease-out-quart` | `cubic-bezier(0.25, 1, 0.5, 1)` | Hovers, image swaps |
| `--ease-in-out-soft` | `cubic-bezier(0.45, 0, 0.55, 1)` | Background color lerps |
| `--dur-micro` | 150ms | Icon press, heart |
| `--dur-ui` | 220ms | Buttons, swatches, filters |
| `--dur-reveal` | 700ms | whileInView text/blocks |
| `--dur-page` | 380ms | Route transition opacity/y |
| `--dur-drawer` | 420ms | Cart drawer / size chart |
| `--stagger` | 60–90ms | List / bento children |
| `--parallax-max` | 8–14% translateY | Editorial only |

**Animate only:** `transform`, `opacity` (and `clip-path` for kinetic lines if used).  
**Never animate:** `width`, `height`, `top`, `left`, `box-shadow`, filter blur on scroll.

**Reduced motion:** all entrance/parallax/page transitions → instant opacity 1 / transform none; hero video hidden; hover image-swap OK as instant swap.

**No Lenis / no magnetic cursor / no GSAP Pin** (Tier 1 lock).

---

## 2. Vertical Journey (background + companion)

| Scroll zone | Background | Companion UI |
|---|---|---|
| Hero | `#3B2F5C` | Progress: thin top line OR discreet season label only |
| Collections Bento | lerp → `#F7F4F8` | — |
| Editorial / Lookbook | soft dusk wash `#EDE8F2` → hint of violet | Caption fade |
| Featured / PLP teaser | `#F7F4F8` | — |
| Footer | `#3B2F5C` | — |

Implementation: CSS variables updated via Framer Motion `useScroll` + `useTransform` on a wrapper `backgroundColor` (compositor-friendly), not layout thrash.

Sticky CTA (mobile): bottom bar — WhatsApp float sits **above** it with safe gap (`bottom: calc(ctaHeight + 16px + safe-area)`). Z-index: hero media 0 · chrome 20 · sticky CTA 40 · WhatsApp 45 · cookie 50 · modals 60.

---

## 3. Motion Map by Page

### Global / Chrome
- **Header:** on scrollY > 24px → glass (`backdrop-filter` static) + `background-color` opacity via transform-free paint; height unchanged.
- **Locale HE|EN:** 150ms opacity crossfade on labels.
- **Cart badge / wishlist count:** scale 1 → 1.12 → 1 (`--ease-out-expo`, 220ms) on increment.
- **Page transition:** outgoing `opacity 1→0` + `y: 0→8`; incoming `opacity 0→1` + `y: 12→0` (380ms). LCP route (`/`) — **no** fade on hero poster.
- **Cookie bar:** slide up `y: 16→0` once; dismiss `y→16` + opacity 0.

### `/` Home
| Section | Motion |
|---|---|
| Hero poster | Visible immediately (SSR). Zero opacity fade on poster. |
| Hero video | Lazy mount; fade video layer 0→1 in 800ms only after `canplay`; loop soft crossfade optional. |
| Nav / logo / links | Stagger drop-in `y: -12→0` (matches kit), once. |
| H1 lines | Mask/clip rise per line (`y: 28→0`, stagger 120ms) — kinetic but light (no SplitText letter explosion on mobile). |
| Polaroid | `y: -44→0` + rotate `-22deg→-13deg` (springy expo). |
| Watermark | `y: 18→0` opacity. |
| Collections Bento | `whileInView` children stagger 70ms, `y: 24→0`, once. Hover: image scale 1.04 (transform). |
| Editorial | Parallax image `y` within ±10% of scroll through section; captions reveal. |
| Featured products | Card `whileInView`; hover = second image opacity 0→1 (transform none on img stack). |
| Sticky CTA | Appears after hero exits viewport (`y: 20→0`). |

### `/shop` PLP
- Filter chip toggle: 150ms background/opacity.
- Grid items: stagger on first paint / filter change (cap 12 animated to protect FPS).
- Sort dropdown: opacity + `y: -6→0`.
- Empty state: fade only.

### `/shop/[slug]` PDP
- Gallery: swatch change → crossfade 220ms between color stacks.
- Thumbnails: active ring opacity.
- Size buttons: press scale 0.97.
- OOS size: no motion beyond opacity 0.45.
- Size chart modal: overlay opacity + panel `y: 24→0`.
- ATC success: button label swap + check icon scale.
- Recently viewed row: horizontal scroll native; cards reveal once.

### `/cart`
- Line add/remove: height avoided — use opacity + `y` then unmount.
- Free-shipping bar: width via `scaleX` transform from 0→progress (transform-origin inline-start for RTL).
- Coupon apply: success shimmer once on total (CSS gradient translateX).

### `/checkout` → `/order/[id]`
- Steps: opacity crossfade (no carousel slide jacking).
- Pay method cards: border/ring opacity only.
- Success: order number `y: 12→0`; confetti **forbidden**; one calm check scale.

### Modals / drawers
- Size chart, mobile nav, cart drawer: scrim opacity + panel `translateX/Y` only.
- Focus trap; Escape closes; reduced-motion = no slide, instant.

---

## 4. Micro-interactions

| Target | Hover / Press |
|---|---|
| Pill CTA | `y: -1px` + Shimmer (Magic UI pattern), peach not required — white/primary fill |
| Arrow circle | rotate 0→-8deg (RTL flip) |
| Product card | second image fade; wishlist heart scale |
| Swatch | scale 1.08 + ring |
| WhatsApp float | pulse opacity 0.85↔1 every 3s (disabled if reduced-motion) |

---

## 5. Performance Guards

- `will-change` only while animating, then clear.
- No scroll-linked `filter` / `box-shadow`.
- Max 1 parallax layer visible.
- Video: `preload="metadata"`, poster first, `prefers-reduced-motion: media { display:none }`.
- Target: 60fps on mid Android; if jank — kill parallax first, then bento stagger.

---

## 6. Explicitly out of scope (documented)

Lenis, GSAP ScrollTrigger pin, magnetic cursor, WebGL, image sequence, scroll-jacking.
