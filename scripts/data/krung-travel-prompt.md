# Krung Travel — "Welcome to Bangkok" cinematic travel booking landing page

Build a single-file, full-bleed, fully responsive travel booking landing page for an invented brand **"Krung Travel"** (Bangkok, Thailand). It has a cinematic three-slide hero with giant gradient-faded titles, drifting volumetric clouds, a soft misty right-to-left wipe between slides, a column of round destination thumbnails on thin concentric rings, a white search bar with working date-range and guest popovers, a "Recomended Places to Stay" grid of eight photo cards, and a shared-element transition from a card to a property detail page with booking. The whole palette is warm sunset peach and mauve. Every visual must match this description exactly.

## Global look

- Page background: solid peach `#f7d9c6` blending to `#fbe7da` then `#fdf0e7`.
- Text: ink `#1d1a1c`, muted `#5c5156`, light muted `#8a7f83`.
- Accents: orange `#f39419`, star yellow `#f7c325`, heart red `#ff4d5e`.
- Fonts: Urbanist (UI + giant titles) and Gilda Display (section headings).
- Custom grey-dot cursor; hide native cursor.
- Fixed nav that turns solid after 30% viewport scroll.

## Hero

Three full-bleed slides with Higgsfield photos (w=2400), mauve top tint, and giant Urbanist titles with frosted vertical gradient fill:
1. WELCOME TO BANGKOK — Bangkok skyline sunset
2. FIND PLACE TO STAY — teak-house river terrace
3. EXPLORE / BANGKOK — temple prang

Volumetric clouds: white-on-black asset with mix-blend-mode screen, bottom bank drifting, top layer fading in on scroll, peach bottom fade into the page.

Right rail: three round thumbnails (tuk-tuk, floating market, Wat Arun) on concentric rings with connector and caption. Soft misty right-to-left wipe (1.25 s) between slides — never a plain crossfade. Auto-advance every 5.2 s.

## Search + stays + detail

White search bar with Bangkok / Check in / Check out / Visitors fields, calendar range picker, guests popover, and send that scrolls to stays.

"Recomended Places to Stay" (spelling intentional): eight photo cards with price pill, heart, stars; shared-element flight into a full-screen detail page with booking card, amenities, similar stays.

Use only the listed Higgsfield image URLs. No real brands. Responsive at ≤1000 px and ≤640 px with no horizontal scroll.
