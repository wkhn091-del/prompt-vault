import { buildBlendyFullPreviewHtml } from "./blendy-preview";

/** Mirrored flavour sheets in Supabase Storage `previews`. */
export const BLENDY_SHEETS = {
  berry:
    "https://nbaiesobfntxhitwgwjo.supabase.co/storage/v1/object/public/previews/d08e5c8eebf241202dcf.png",
  kiwi:
    "https://nbaiesobfntxhitwgwjo.supabase.co/storage/v1/object/public/previews/ecf76113248ce152629a.png",
  banana:
    "https://nbaiesobfntxhitwgwjo.supabase.co/storage/v1/object/public/previews/8d418c366b92b1c204bd.png",
  strawberry:
    "https://nbaiesobfntxhitwgwjo.supabase.co/storage/v1/object/public/previews/03e87e040665b06fff52.png",
} as const;

/**
 * Local full-fidelity live previews keyed by slug.
 * Used when `preview_html` is not yet in the DB row (pre-migration) or as a
 * high-fidelity override for known MotionSites recreations.
 */
const BUILDERS: Record<string, () => string> = {
  blendy: () => buildBlendyFullPreviewHtml({ ...BLENDY_SHEETS }),
};

/**
 * Same-origin kit HTML (keeps scripts/CDN — better than sanitized srcdoc).
 * Keep in sync with public/kits/<slug>/index.html site cards (not motion demos).
 */
const LIVE_SRC: Record<string, string> = {
  "aperture-row": "/kits/aperture-row/index.html",
  axon: "/kits/axon/index.html",
  "beit-kodesh": "/kits/beit-kodesh/index.html",
  berrywell: "/kits/berrywell/index.html",
  blendy: "/kits/blendy/index.html",
  butterly: "/kits/butterly/index.html",
  "embers-foundry": "/kits/embers-foundry/index.html",
  "facet-glass-hero": "/kits/facet-glass-hero/index.html",
  fernhollow: "/kits/fernhollow/index.html",
  frostgate: "/kits/frostgate/index.html",
  haldoren: "/kits/haldoren/index.html",
  harborlux: "/kits/harborlux/index.html",
  "helio-co": "/kits/helio-co/index.html",
  hiven: "/kits/hiven/index.html",
  jack: "/kits/jack/index.html",
  "krung-travel": "/kits/krung-travel/index.html",
  "kv-freight": "/kits/kv-freight/index.html",
  "leon-vasari": "/kits/leon-vasari/index.html",
  "maison-vell": "/kits/maison-vell/index.html",
  maren: "/kits/maren/index.html",
  "moo-moo": "/kits/moo-moo/index.html",
  mossline: "/kits/mossline/index.html",
  "noa-ellsworth": "/kits/noa-ellsworth/index.html",
  "novu-london": "/kits/novu-london/index.html",
  nowhere: "/kits/nowhere/index.html",
  stride: "/kits/stride/index.html",
  tidewell: "/kits/tidewell/index.html",
  "try-the-look": "/kits/try-the-look/index.html",
  vell: "/kits/vell/index.html",
  virtualfit: "/kits/virtualfit/index.html",
  zestwell: "/kits/zestwell/index.html",
};

export function localLivePreviewHtml(slug: string): string | null {
  const build = BUILDERS[slug.toLowerCase()];
  return build ? build() : null;
}

export function localLivePreviewSrc(slug: string): string | null {
  return LIVE_SRC[slug.toLowerCase()] ?? null;
}

export function hasLocalLivePreview(slug: string | null | undefined): boolean {
  if (!slug) return false;
  const key = slug.toLowerCase();
  return Boolean(LIVE_SRC[key] || BUILDERS[key]);
}

/** Fetch kit HTML for copy/browse when DB preview_html is empty. */
export async function fetchLivePreviewHtml(
  slug: string | null | undefined,
): Promise<string | null> {
  if (!slug) return null;
  const inline = localLivePreviewHtml(slug);
  if (inline && inline.trim().length > 20) return inline;
  const src = localLivePreviewSrc(slug);
  if (!src) return null;
  try {
    const res = await fetch(src, { cache: "force-cache" });
    if (!res.ok) return null;
    const text = await res.text();
    return text.trim().length > 20 ? text : null;
  } catch {
    return null;
  }
}
