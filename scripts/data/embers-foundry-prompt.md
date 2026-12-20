# Embers Foundry: recreation prompt

Build a single-file, two-state landing page called "Embers Foundry". It is a dark, cinematic, full-viewport page with no document scroll. The first state is a hero: a straight-on view of an iron gate in a stone courtyard, with a giant word "Embers" behind two charcoal rock mounds. The second state ("section 2") shows the same courtyard from a three-quarter angle, with a title, a paragraph and three image cards. One wheel tick, swipe or key press switches between the states. Between them, a pre-rendered camera-move video is scrubbed from a frame cache while the text animates with masks. Every timing below was measured frame by frame from the reference reel. Copy the numbers exactly.

## 1. Assets (use these exact URLs; do not re-host)

Every image goes through the Higgsfield image proxy. The pattern is https://images.higgs.ai/?default=1&output=webp&url=ENCODED_RESULT_URL&w=WIDTH&q=85.

| Role | Exact URL used in the page | Notes |
|---|---|---|
| Hero background plate (straight-on view, no UI, no word, no mounds) | https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261123_061107_c3030a30-c49e-4b74-be3f-c8a0750c193b.png&w=1344&q=85 | 1344×752 source. Dark stone courtyard, black iron torii-style gate with a glowing molten copper disc behind its bars, two braziers with flames, warm skylight slit at the top, wet reflective floor, dark red tree at the right edge. |
| Section 2 background plate (three-quarter view of the same courtyard) | https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261123_061140_af2262a5-c52c-472a-be3c-ccfbdf621c3a.png&w=1344&q=85 | 1344×752. Gate on the right two-thirds, skylight running diagonally, dark rock in the bottom-left foreground. |
| Rock mounds cut-out (transparent PNG) | https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261123_071757_11ac0e5d-35f5-4e49-bdab-2cee6a7a2ae3.png&w=1344&q=85 | 1344×752 with alpha. Two charcoal rock mounds with an orange rim light. The left mound is highest at the left edge, the right mound is highest at the right edge, and their slopes meet in a V exactly at the bottom centre. The same image is used twice: once clipped to its left half, once to its right half. Load it with crossorigin="anonymous". |
| Card art sheet (2×2 grid) | https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261123_061140_b66e0e91-d128-4f2f-9076-3a6fee12924e.png&w=1024&q=85 | 1024×1024. Top-left: a stone forge hall with columns and a light shaft. Top-right: a lantern-lit workshop with long tables. Bottom-left: an anvil with a glowing bar and sparks. Bottom-right: the iron gate with braziers. Show each quadrant with background-size 200% 200%. |
| Camera-move video (Kling 3.0, 5 s, 24 fps, 121 frames, 1280×716, H.264, no audio) | https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261123_061238_19527355-b1cd-46dc-b72e-6eb7e0efd788.mp4 | Its first frame is the hero plate and its last frame is the section 2 plate. One continuous camera arc to the right. Served with Access-Control-Allow-Origin: *, so fetch it with mode "cors". |

## 2. Fonts

| Family name in CSS | Source file | Axes and use |
|---|---|---|
| "Archivo Wide" (Archivo variable, latin subset) | https://fonts.gstatic.com/s/archivo/v25/k3kQo8UDI-1M0wlSfdnoLg.woff2 | Declare it with font-weight 300 600, font-stretch 62% 125% and font-display swap. It is the display face for the hero title, the big word, the caption numbers and the section 2 title. |
| "Onest" (latin) | https://fonts.gstatic.com/s/onest/v11/gNMKW3F-SZuj7xmf-HY.woff2 | Weight 400 to 500, font-display swap. Body text, nav links, card labels. The body falls back to system-ui and sans-serif. |

In the standalone file both fonts are embedded as base64 WOFF2 data URIs. Body text uses -webkit-font-smoothing: antialiased.

## 3. Document, tokens and scaling

The tab title is "Embers Foundry". Set the viewport meta to width=device-width, initial-scale=1 and the html lang to "en".

Colour tokens: --deep #121110, --dark #1F1815, --accent #5D3827, --soft #C5794B, --light #EDE3DA.

Units: --u = min(100vw / 1440, 100vh / 810). --s = 100vw / 1440. --ease-out = cubic-bezier(.16,1,.3,1).

html and body are 100% tall with overflow hidden, background --deep and color --light. No document scroll.

## 4–12. Interaction, intro, camera scrub, transitions, responsive

Implement the full two-state stage with hero plate, section 2 plate, camera canvas frame cache (WebCodecs, 121 JPEG frames), mounds green-edge cleanup, nav, glyphs, hero UI, section 2 UI, exact WAAPI timings from the reference reel (intro, hero→s2, s2→hero), prefers-reduced-motion instant switch, and phone/tablet/short-landscape breakpoints as specified in the Embers Foundry recreation brief. One wheel tick, swipe, or key switches states; nav and glyphs never move during transitions.
