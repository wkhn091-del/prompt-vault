# MAREN — Asset & UI Sourcing Log (verified)

Generated during Module A research. All media URLs below returned HTTP 200 via `curl -I` unless noted.
Do not use Unsplash+ (paid) assets. Perfume-bottle query ignored — niche is women's fashion / premium basics.

## 1. UI Components (to adapt for HE/RTL + MAREN palette)

### 21st.dev — Heroes
| Component | Source | Use for MAREN |
|---|---|---|
| Minimalist Hero Fashion — Kokonut UI | https://21st.dev/community/components/s/hero | Primary hero structure reference (typography + editorial crop) |
| Product Rail Gallery – Fashion Store Hero — DHxWhy | https://21st.dev/community/components/s/hero | PLP / collection rail on home |
| Editorial Collage Hero — felipemenezes098 | https://21st.dev/community/components/s/hero | Lookbook / asymmetric collage section |
| Glass Fold — Meer bahadin | https://21st.dev/community/components/s/hero | Glass nav / sticky glass CTA mechanics |
| Floating Glassmorphic Navbar | https://21st.dev/community/components/s/hero | Header glass + pill indicator idea |

Catalog: https://21st.dev/community/components/s/hero.md  
MCP note: `plugin-21st-21st` requires auth before live TSX install.

### Magic UI (open source — GitHub + 21st library)
Library: https://21st.dev/@dillionverma/library/magic-ui.md  
GitHub: https://github.com/magicuidesign/magicui

| Component | Role in MAREN Tier 1 |
|---|---|
| Shimmer Button | Primary CTA (View product / Checkout) |
| Border Beam / Shine Border | Featured product frame |
| Bento Grid | Home collections (asymmetric — Anti-Template) |
| Animated Grid Pattern | Subtle page background grain alternative |
| Text Reveal / Blur Fade | Scroll reveals (transform/opacity only) |
| Marquee | Trust strip / payment methods |
| Magic Card | Product card hover glow |
| Interactive Hover Button | Secondary CTAs |
| Hero Video Dialog | Optional — not needed if full-bleed hero video |

### Scrollhaus.ai — Motion patterns (lightweight only)
Site: https://scrollhaus.ai/  
Tier-1-safe fashion ecommerce references (NO 3D templates):
- **STROLL CLUB** — Three looks, one walk (Ecommerce)
- **CORVANE** — Autumn Winter 2027 Runway (Ecommerce) — season motif matches MAREN Winter
- **VELOUR** — Ecommerce
- **NULLFORM** — Clothes hero (Hero, keep light)
- **Lowpass** — Sneaker Drop (Ecommerce rail mechanics)

Extract: scroll-triggered text reveal, staggered product fade, section background color lerp.  
Reject: any Scrollhaus entry tagged 3D Website / WebGL for this Tier 1 build.

### Uiverse.io — Micro-interactions
Browse: https://uiverse.io/elements?page=1  
Patterns to port into Tailwind (names from listing; adapt CSS → Tailwind modules):
- Pill CTA with soft lift (hover translateY + opacity)
- Circular icon buttons (wishlist / cart) — glass border
- Input focus ring for checkout / coupon field
- Skeleton-free loaders → thin indeterminate bar under header only

Direct slug pages often 404 without exact author/name; adapt from gallery CSS, do not invent empty shells.

## 2. Photography (Unsplash CDN — verified 200)

Params: heroes `w=1600&q=85`, cards `w=800&q=85`, `auto=format&fit=crop`.

### Hero / Editorial
| Role | URL |
|---|---|
| Hero fashion pose (yellow dress classic) | `https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=1600&q=85` |
| Street shopping editorial | `https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=1600&q=85` |
| Runway / model stride | `https://images.unsplash.com/photo-1469334031218-e382a71b716b?auto=format&fit=crop&w=1600&q=85` |
| Flat lay fashion wide | `https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1600&q=85` |
| Wardrobe / rack atmosphere | `https://images.unsplash.com/photo-1445205170230-053b83016050?auto=format&fit=crop&w=1600&q=85` |

### Product / PLP cards
| Role | URL |
|---|---|
| Portrait fashion | `https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?auto=format&fit=crop&w=800&q=85` |
| Editorial coat | `https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&fit=crop&w=800&q=85` |
| Street style | `https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=800&q=85` |
| Dress detail | `https://images.unsplash.com/photo-1496747611176-843222e1e57c?auto=format&fit=crop&w=800&q=85` |
| Fashion portrait 2 | `https://images.unsplash.com/photo-1485968579580-b6d095142e6e?auto=format&fit=crop&w=800&q=85` |
| Boutique interior | `https://images.unsplash.com/photo-1441984904996-e0b6ba687e04?auto=format&fit=crop&w=800&q=85` |
| Knit / sweater | `https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&w=800&q=85` |
| Trousers flat | `https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?auto=format&fit=crop&w=800&q=85` |
| Tee close-up | `https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?auto=format&fit=crop&w=800&q=85` |
| Menswear ref (skip for women's SKUs) | `https://images.unsplash.com/photo-1552374196-1ab2a1c593e8?auto=format&fit=crop&w=800&q=85` |

Mark all stock as atmosphere / הדמיה until real product photos exist (Mission rule 13).

## 3. Video (verified 200 + size)

| Asset | URL | Size | Decision |
|---|---|---|---|
| MAREN reference hero (CloudFront) | `https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261023_025313_55b6366d-3ee5-448c-bb62-1baff437ed32.mp4` | ~10.3 MB | Prefer poster SSR + lazy video; optional if LCP budget allows |
| MAREN poster | `https://d2ol7oe51mr4n9.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/8c8bd1ea-b9f8-4755-b2db-ca972fa9a381.jpg` | 200 OK | Default LCP poster |
| MAREN polaroid | `https://d2ol7oe51mr4n9.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/4612f265-40f3-4fc9-af4c-b03c289c2b75.jpg` | 200 OK | Polaroid / editorial inset |
| Pexels fashion 3121459 HD | `https://videos.pexels.com/video-files/3121459/3121459-hd_1920_1080_24fps.mp4` | ~26.5 MB | Too heavy — do not use for initial load |
| Pexels 3121459 SD | `https://videos.pexels.com/video-files/3121459/3121459-sd_640_360_24fps.mp4` | ~3.0 MB | Mobile fallback candidate |
| Pexels 855282 SD | `https://videos.pexels.com/video-files/855282/855282-sd_640_360_25fps.mp4` | ~1.0 MB | Preferred lightweight ambient loop |
| Pexels 3195394 HD | `https://videos.pexels.com/video-files/3195394/3195394-hd_1920_1080_25fps.mp4` | ~2.6 MB | Desktop ambient option |
| Poster still for 3121459 | `https://images.pexels.com/videos/3121459/free-video-3121459.jpg?auto=compress&cs=tinysrgb&w=1600` | 200 OK | Poster if using Pexels clip |

Hero strategy recommendation (pending Group 3 confirm):
1. SSR poster = MAREN CloudFront JPG (LCP, no fade-in)
2. Lazy `<video preload="metadata" muted playsInline loop>` = Pexels 855282 SD on mobile / 3195394 HD on desktop, OR MAREN CF video if quality wins after budget check
3. `prefers-reduced-motion`: video hidden, poster only

## 4. Rejected / blocked
- Unsplash HTML search pages: bot challenge (Anubis) — used direct `images.unsplash.com` IDs instead
- Unsplash+ editorial IDs from web search — paid license, excluded
- Several guessed Pexels IDs — 404
- 21st MCP — needsAuth before TSX pull
- Perfume-bottle Unsplash path — wrong niche

## 5. Prompt Vault live sources (prompt-vault-tan.vercel.app)

Browsed 2026-11-26 — pull patterns + owned assets:

| Source | URL | What we take for MAREN |
|---|---|---|
| **Maren kit #1** | `/kits/maren/index.html` | Exact hero: film-gate, grid, watermark, polaroid −13°, glass icon btns, CloudFront poster+video+polaroid |
| Local kit | `public/kits/maren/` | Same HTML + `poster.jpg` |
| **Maison Vell** | `/kits/maison-vell` | Shop-the-look row, wishlist heart + quick-add +, light product surfaces, LOOK caption under editorial |
| **Try the Look** | `/kits/try-the-look` | Look pins → size pick → bag (local only); skip Nike branding — keep interaction pattern light |
| Academy Sites | `/websites` | Tier 1 ecommerce curriculum confirms faceted search + cart truth |
| Animations | `/animations` | Maren listed as Hero kit #7 (locked in academy UI; live kit still public) |

Hero media (owned, verified 200):
- Poster: `…/8c8bd1ea-b9f8-4755-b2db-ca972fa9a381.jpg`
- Video: `…/hf_20261023_025313_55b6366d-3ee5-448c-bb62-1baff437ed32.mp4` (~10MB — prefer for fidelity; Pexels SD fallback if LCP budget fails)
- Polaroid: `…/4612f265-40f3-4fc9-af4c-b03c289c2b75.jpg`
- Local poster: `/kits/maren/poster.jpg`

## 6. Integration gate
Architecture + Art + Motion approved. Core build uses this pack + vault kits above.
