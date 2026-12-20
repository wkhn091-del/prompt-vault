# Facet — smoked-glass WebGL hero (live kit)

Live one-screen WebGL hero for a fictional real-time material studio called **Facet**. The page is shattered into thick smoked-glass shards that tilt toward the cursor; “Read paper” shatters them into a definitions view.

**This vault card points at the live kit only.** The proprietary source prompt text is for personal/client projects under MotionSites terms and is intentionally **not** stored here — open the live preview instead of copying a full recreation brief.

## Live kit

- Path: `/kits/facet-glass-hero/index.html` (also `/facet-glass-hero.html`)
- Stack: plain HTML/CSS/JS, three.js 0.169.0 (jsDelivr), Inter from Google Fonts
- No build step, no images — content drawn in code
- Needs WebGL; serve over http (not raw `file://`)

## What you should see

- Dark charcoal glass shards with bright rims on `#050507`
- Whole slab tilts with the pointer; hovered shard lifts and gains sheen
- “Read paper →” flies shards away into the five-terms view; “← Back” reassembles
- Reduced-motion / no-WebGL: static HTML fallback
