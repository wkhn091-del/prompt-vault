# Noa Ellsworth — 66,000-dot WebGL botanist bust (live kit)

Live one-screen portfolio hero: the head-and-shoulders bust of a fictional botanist, **Noa Ellsworth**, drawn as ~66,000 soft glowing dots in WebGL (three.js). A ring loader tracks the real model download; at 100% the dots arc from the ring into place. The cursor becomes a small light that brightens nearby dots and gently turns her head.

**This vault card points at the live kit only.** The proprietary source prompt text is for personal/client projects under MotionSites terms and is intentionally **not** stored here — open the live preview instead of copying a full recreation brief.

## Live kit

- Path: `/kits/noa-ellsworth/index.html`
- Stack: plain HTML/CSS + ES module, three.js 0.170.0 (jsDelivr), GLTFLoader + MeshSurfaceSampler, Geist / Geist Mono / Instrument Serif
- GLB bust streamed from CloudFront (CORS open); serve over http (not raw `file://`)
- Needs WebGL

## What you should see

- Dark moss-black room (`#0f110d`), cream type, moss-green dots, sage glints
- Loader ring of 96 dots + counter climbing with real download progress
- Assemble over ~2.6 s; diagonal cream shine once; periodic sage glint across visor then leaves
- Cursor light + head turn; dust + film grain; reduced-motion skips entrance/shine/glint

Credit: Motionsites AI (Viktor Oddy) · personal Owned recreation.
