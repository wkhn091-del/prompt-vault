# Novu® London — full recreation brief

Build a single-page, three-section fashion landing page for a fictional digital-fashion label called **Novu®**. Its mascot is a photoreal 3D fennec fox in orange shield sunglasses, a chunky silver chain and an oversized white varsity jacket. The page has three sections: a hero with a giant wordmark, a pinned "story" section, and a partners carousel with a footer. Behind the hero and the story runs **one continuous scroll-scrubbed video**. The fox walks in place the whole time while the camera orbits all the way around it (front close-up → profile → back → profile walk → front) and pulls back to the full body. Scrolling down plays the orbit forward; scrolling up plays it backward. The look is a pale, warm, grainy photo studio, with black ink type and one hot orange accent.

Build as one HTML file with inline CSS and JS. Load mp4box.js 0.5.2 and Lenis 1.1.13 from jsDelivr.

## Assets (exact URLs)

- Scene video (241 frames, 24 fps, 1280×720): https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261107_145142_a39216fc-13cf-4ce3-baf8-d9bdbfd5f955.mp4
- Hero still: https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261107_005547_8a9e6889-76aa-4688-81b5-4452d9afa4ad.png&w=2048&q=85
- Story still: https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261107_005547_a3e2027b-0bcb-455d-bef4-6c0c6d722cb1.png&w=2048&q=85
- Partner sheet (3×2): https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261107_005542_4250aa05-1091-4015-b242-d58db718f6b7.png&w=2000&q=85

## Look & scale

- Colours: background #e9e6e1, ink #0b0b0b, mute #77736d, pill rgba(255,255,255,.42), accent #ff5a1f.
- Fonts: Archivo (stretch 62–125%) and Outfit (mini logo only), latin WOFF2 from fonts.gstatic.com or base64.
- Frame 1440×900: u = clientWidth/1440, n = min(vw/1440, 100svh/760); ≤820px → both = 100vw/390.
- Fixed film grain (SVG feTurbulence) and vignette layers.

## Sections

1. **Nav / bottom bar** — PLAY TRAILER, HIGH-FASHION NOVUS, VIEW MARKETPLACE, menu overlay (01 The Drop / 02 The Walk / 03 Partners), OUR ROADMAP, NOVUBAR (4 scroll stops + Space), Fashion Index, blinking dots. Mini Novu® logo after scroll.
2. **Hero + story stage** — sticky WebCodecs-scrubbed canvas (software decode, JPEG frame cache, sub-frame blend, edge colour fill). Wordmark Novu® LONDON with fitted letter-spacing. Story panels STREETWEAR / NOVUWALK with progress dashes; Panel 01 slides right while the fox walks left.
3. **Partners** — 12 cards (6×2) from the sheet crop, drag + auto-drift track, footer quote and links.

Phones and prefers-reduced-motion: stills instead of video, stacked layout, no Lenis. Opening WAAPI timeline after fonts load.
