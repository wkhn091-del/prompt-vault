# MAREN — PROJECT BRIEF (Module A Research Locked)

**Status:** Module A core build LIVE in `/maren` (Tier 1). Motion + Art + Architecture approved. Vault sources pulled from prompt-vault-tan.vercel.app (Maren kit, Maison Vell patterns).

## Art Direction Lock
- Direction A: Neve Tzedek Dusk (hero video + watermark + polaroid)
- Palette/type/tokens as in A-2
- Copy Deck HE default + EN toggle approved  
**Tier:** 1 (ultra-fast commerce, no 3D)  
**Market:** Israel — Hebrew RTL default + EN/HE toggle  
**Demo level:** Production-feeling DTC boutique

---

## Brand & Infrastructure

| Field | Decision |
|---|---|
| Name | MAREN |
| Niche | Women's fashion + Premium Basics (clean cuts, quality fabrics, light evening + everyday) |
| Model | DTC via site |
| Catalog | ~20–30 SKUs · 3–4 collections: חולצות, מכנסיים, שמלות, אקססוריז |
| Palette | Luxury ice gallery: Ink `#16191F` · Paper `#F7F9FC` · Ice `#E9F0F7` · Accent champagne `#C4A484` · (was purple dusk; updated to boutique luxury) |
| Type EN | Playfair Display (headings) + Inter Tight (body) |
| Type HE | Heebo / Assistant |
| Logo | Typographic wordmark MAREN (no external logo) |
| Conversion | Full cart checkout + floating WhatsApp |
| WhatsApp | `972500000000` · opener: `היי MAREN, אשמח לעזרה לגבי פריט מהאתר...` (+ product name on PDP) |
| Studio pickup | שבזי 42, נווה צדק, תל אביב (תיאום מראש) |
| Contact | hello@maren-studio.co.il · 050-000-0000 |

## Immersive / Motion (Tier 1)

**Build:** Framer Motion/CSS (transform+opacity), page transitions, product hover second-image swap, sticky CTA, WhatsApp float, scroll reveals, asymmetric Bento, light editorial parallax.  
**Do not build:** Canvas Sequence, R3F, Shaders, magnetic cursor, Lenis.  
**Hero:** SSR poster (LCP) + lazy muted loop video ≤~3MB (Pexels SD preferred).  
**Perf iron rules:** LCP &lt; 2.5s mobile · WebP/AVIF + srcset · `prefers-reduced-motion`.

## Commerce Logic

- Variants: color × size; per-color gallery (3–4 images); swatch swaps gallery instantly  
- Sizes: XS–XL · accessories One Size · size-chart modal (cm) + WhatsApp  
- OOS: grey + strikethrough + "עדכנו אותי" (Zod API, no real email) · keep in catalog  
- Filters: category, color, size, price, tags (חדש/במבצע)  
- Sort: recommended, newest, price asc/desc  
- Promos now: sale price + % badge, coupon `MAREN10` (−10%), free shipping ≥ ₪350 with cart progress bar  
- Deferred: 1+1, loyalty club  
- Shipping: ₪29 flat IL · free ≥ ₪350 · pickup free (TLV) · 2–4 business days  
- Returns: 14 days · first size exchange free  
- Checkout: Guest only · mock card / Bit / Apple Pay UI · success screen with order id  
- Wishlist + recently viewed: localStorage  

## Legal (demo)

- Pages: Accessibility (AA, ת״י 5568), Terms, Privacy, Shipping & Returns  
- Cookie banner (essential / analytics) → localStorage  
- No real invoicing (Morning/Green Invoice → production)  

## Security / Integrations (demo)

- Orders: Zod-validated API route → mock confirmation + localStorage history · no Slack/webhook  
- CMS: local Sanity-shaped schema + rich mock dataset (no live Sanity dependency for first run)  
- Auth: none in Module A (Clerk/NextAuth → Modules B/C)  
- GA4 / Meta / Turnstile / Clarity: env placeholders, scripts load only when keys set  
- KPIs: ATC rate, checkout start, WhatsApp click, free-shipping threshold conversion  

## Asset pack

See `scripts/data/maren-asset-sourcing.md` (verified Unsplash/Pexels/CF URLs + UI sources).
