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
 * Public /kits URL — middleware rewrites to /api/kit (auth + coin unlock).
 * Keep /kits/ prefix so LoopHtmlPreview treats it as a trusted live iframe src
 * (relative assets + director injection). Do not point at /api/kit directly.
 */
function kitIndex(slug: string): string {
  return `/kits/${slug}/index.html`;
}

const LIVE_SRC: Record<string, string> = {
  "aperture-row": kitIndex("aperture-row"),
  axon: kitIndex("axon"),
  "beit-kodesh": kitIndex("beit-kodesh"),
  berrywell: kitIndex("berrywell"),
  blendy: kitIndex("blendy"),
  "bowl-room": kitIndex("bowl-room"),
  butterly: kitIndex("butterly"),
  "copperline-gym": kitIndex("copperline-gym"),
  "embers-foundry": kitIndex("embers-foundry"),
  "facet-glass-hero": kitIndex("facet-glass-hero"),
  fernhollow: kitIndex("fernhollow"),
  frostgate: kitIndex("frostgate"),
  haldoren: kitIndex("haldoren"),
  "halden-peaks": kitIndex("halden-peaks"),
  harborlux: kitIndex("harborlux"),
  "helio-co": kitIndex("helio-co"),
  hiven: kitIndex("hiven"),
  jack: kitIndex("jack"),
  "krung-travel": kitIndex("krung-travel"),
  "kv-freight": kitIndex("kv-freight"),
  "leon-vasari": kitIndex("leon-vasari"),
  "lume-cream": kitIndex("lume-cream"),
  "maison-levain": kitIndex("maison-levain"),
  "maison-vell": kitIndex("maison-vell"),
  maren: kitIndex("maren"),
  "moo-moo": kitIndex("moo-moo"),
  mossline: kitIndex("mossline"),
  "noa-ellsworth": kitIndex("noa-ellsworth"),
  "noir-co": kitIndex("noir-co"),
  "novu-london": kitIndex("novu-london"),
  nowhere: kitIndex("nowhere"),
  stillwater: kitIndex("stillwater"),
  stride: kitIndex("stride"),
  tidewell: kitIndex("tidewell"),
  "try-the-look": kitIndex("try-the-look"),
  vell: kitIndex("vell"),
  virtualfit: kitIndex("virtualfit"),
  "volta-haus": kitIndex("volta-haus"),
  zestwell: kitIndex("zestwell"),
};

/**
 * Public teaser stills (not under /kits — no auth gate on static images).
 * Files live in public/kit-posters/<slug>.{jpg,webp,png}
 */
export function kitPosterSrc(slug: string): string {
  return `/kit-posters/${slug.toLowerCase()}.jpg`;
}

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
    const res = await fetch(src, {
      cache: "no-store",
      credentials: "include",
    });
    if (!res.ok) return null;
    const text = await res.text();
    return text.trim().length > 20 ? text : null;
  } catch {
    return null;
  }
}
