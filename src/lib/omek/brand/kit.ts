import { z } from "zod";

/**
 * A brand kit: the business's colours (each with a role), type, shape, motion
 * and voice. Client-safe. Every format and skill the AI writes can be told to
 * use one, and it exports as BRAND.md, brand.css and brand.json.
 */

const hex = z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, "צבע בפורמט #RRGGBB");

export const COLOR_ROLES = ["background", "surface", "text", "muted", "primary", "accent", "success", "danger"] as const;
export type ColorRole = (typeof COLOR_ROLES)[number];
export const COLOR_ROLE_LABELS: Record<ColorRole, string> = {
  background: "רקע",
  surface: "משטחים וכרטיסים",
  text: "טקסט",
  muted: "טקסט משני",
  primary: "צבע ראשי (כפתורים)",
  accent: "צבע הדגשה",
  success: "הצלחה",
  danger: "שגיאה",
};

export const HEBREW_FONTS = ["Heebo", "Assistant", "Rubik", "Frank Ruhl Libre", "Noto Serif Hebrew", "Secular One", "Varela Round", "Suez One", "Alef", "Karantina", "Bellefair", "David Libre"] as const;

export const brandKitSchema = z.object({
  name: z.string().trim().min(1).max(80),
  tagline: z.string().trim().max(160).default(""),
  business: z.string().trim().max(200).default(""),
  audience: z.string().trim().max(300).default(""),
  colors: z.object(Object.fromEntries(COLOR_ROLES.map((r) => [r, hex])) as Record<ColorRole, typeof hex>),
  fonts: z.object({
    display: z.string().trim().min(2).max(60),
    body: z.string().trim().min(2).max(60),
  }),
  radius: z.enum(["sharp", "soft", "round"]).default("soft"),
  motion: z.enum(["calm", "lively", "cinematic"]).default("calm"),
  mode: z.enum(["dark", "light"]).default("light"),
  voice: z.object({
    tone: z.array(z.string().trim().min(1).max(30)).max(5).default([]),
    address: z.enum(["you-plural", "you-female", "you-male", "neutral"]).default("you-plural"),
    sample: z.array(z.string().trim().min(1).max(160)).max(5).default([]),
    avoid: z.array(z.string().trim().min(1).max(80)).max(8).default([]),
  }),
  logoText: z.string().trim().max(40).default(""),
});

export type BrandKit = z.infer<typeof brandKitSchema>;
export type BrandKitRow = { id: string; name: string; kit: BrandKit; updated_at: string };

/** localStorage key for the brand the AI tools use, and the event fired when it changes. */
export const ACTIVE_BRAND_KEY = "omek-active-brand";
export const BRAND_CHANGED = "omek-brand-changed";

export const BRAND_LIMITS: Record<string, number> = { free: 1, course: 3, pro: 20, admin: 100 };

export const RADIUS_PX: Record<BrandKit["radius"], { sm: number; md: number; lg: number }> = {
  sharp: { sm: 2, md: 4, lg: 8 },
  soft: { sm: 6, md: 12, lg: 20 },
  round: { sm: 10, md: 18, lg: 28 },
};
export const MOTION: Record<BrandKit["motion"], { fast: number; base: number; slow: number; ease: string; label: string }> = {
  calm: { fast: 160, base: 260, slow: 420, ease: "cubic-bezier(0.22, 0.8, 0.24, 1)", label: "רגוע" },
  lively: { fast: 120, base: 200, slow: 320, ease: "cubic-bezier(0.34, 1.56, 0.64, 1)", label: "תוסס" },
  cinematic: { fast: 220, base: 480, slow: 900, ease: "cubic-bezier(0.16, 1, 0.3, 1)", label: "קולנועי" },
};
const ADDRESS: Record<BrandKit["voice"]["address"], string> = {
  "you-plural": "plural (אתם)",
  "you-female": "feminine singular (את)",
  "you-male": "masculine singular (אתה)",
  neutral: "neutral, avoid gendered verbs where possible",
};

export const STARTER_KIT: BrandKit = {
  name: "המותג שלי",
  tagline: "",
  business: "",
  audience: "",
  colors: { background: "#faf7f2", surface: "#ffffff", text: "#1b1714", muted: "#6b625a", primary: "#c2410c", accent: "#d4a373", success: "#2f855a", danger: "#c53030" },
  fonts: { display: "Frank Ruhl Libre", body: "Heebo" },
  radius: "soft",
  motion: "calm",
  mode: "light",
  voice: { tone: ["חם", "מקצועי"], address: "you-plural", sample: [], avoid: ["דחיפות מזויפת"] },
  logoText: "",
};

/** WCAG contrast ratio between two #RRGGBB colours. */
export function contrast(a: string, b: string): number {
  const lum = (h: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(h.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100;
}

/** Readability problems worth fixing before the kit is used (AA: 4.5 for text, 3 for large/UI). */
export function contrastIssues(k: BrandKit): string[] {
  const c = k.colors;
  const out: string[] = [];
  if (contrast(c.text, c.background) < 4.5) out.push(`הטקסט על הרקע חלש מדי (${contrast(c.text, c.background)}:1, צריך 4.5:1)`);
  if (contrast(c.text, c.surface) < 4.5) out.push(`הטקסט על הכרטיסים חלש מדי (${contrast(c.text, c.surface)}:1)`);
  if (contrast(c.muted, c.background) < 3) out.push(`הטקסט המשני כמעט לא נקרא (${contrast(c.muted, c.background)}:1)`);
  const onPrimary = contrast("#ffffff", c.primary) >= contrast("#111111", c.primary) ? "#ffffff" : "#111111";
  if (contrast(onPrimary, c.primary) < 4.5) out.push(`כיתוב על הכפתור הראשי לא נקרא היטב (${contrast(onPrimary, c.primary)}:1)`);
  return out;
}

/** The text colour that reads best on the primary colour. */
export function onPrimary(k: BrandKit): string {
  return contrast("#ffffff", k.colors.primary) >= contrast("#111111", k.colors.primary) ? "#ffffff" : "#111111";
}

export function slugName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "brand";
}

/** brand.css: CSS variables plus a Tailwind v4 @theme block. */
export function brandCss(k: BrandKit): string {
  const r = RADIUS_PX[k.radius];
  const m = MOTION[k.motion];
  const vars = COLOR_ROLES.map((role) => `  --brand-${role}: ${k.colors[role]};`).join("\n");
  const theme = COLOR_ROLES.map((role) => `  --color-${role}: ${k.colors[role]};`).join("\n");
  return `/* ${k.name}: brand tokens (generated by Omek OS) */
:root {
${vars}
  --brand-on-primary: ${onPrimary(k)};
  --brand-font-display: "${k.fonts.display}", serif;
  --brand-font-body: "${k.fonts.body}", system-ui, sans-serif;
  --brand-radius-sm: ${r.sm}px;
  --brand-radius-md: ${r.md}px;
  --brand-radius-lg: ${r.lg}px;
  --brand-ease: ${m.ease};
  --brand-motion-fast: ${m.fast}ms;
  --brand-motion-base: ${m.base}ms;
  --brand-motion-slow: ${m.slow}ms;
}

/* Tailwind v4 */
@theme {
${theme}
  --font-display: "${k.fonts.display}", serif;
  --font-body: "${k.fonts.body}", system-ui, sans-serif;
  --radius-sm: ${r.sm}px;
  --radius-md: ${r.md}px;
  --radius-lg: ${r.lg}px;
}

@media (prefers-reduced-motion: reduce) {
  :root { --brand-motion-fast: 0ms; --brand-motion-base: 0ms; --brand-motion-slow: 0ms; }
}
`;
}

/** BRAND.md: the kit as instructions any AI tool or developer can follow. */
export function brandMarkdown(k: BrandKit): string {
  const r = RADIUS_PX[k.radius];
  const m = MOTION[k.motion];
  const rows = COLOR_ROLES.map((role) => `| ${role} | \`${k.colors[role]}\` | ${COLOR_ROLE_LABELS[role]} |`).join("\n");
  return `# Brand: ${k.name}
${k.tagline ? `> ${k.tagline}\n` : ""}
Use this brand in everything you build or write for ${k.name}${k.business ? ` (${k.business})` : ""}. It overrides any default palette, font or tone in other instructions.
${k.audience ? `\n**Audience:** ${k.audience}\n` : ""}
## Colours (${k.mode} mode)
| Role | Hex | Use |
|---|---|---|
${rows}

Text on the primary colour: \`${onPrimary(k)}\`. Keep body text at 4.5:1 contrast or better.

## Type
- Display / headlines: **${k.fonts.display}**
- Body / UI: **${k.fonts.body}**
- Hebrew first, \`dir="rtl"\`, numbers and prices in \`<bdi>\`.

## Shape and motion
- Radius: ${r.sm}px / ${r.md}px / ${r.lg}px (${k.radius}).
- Motion: ${m.label}. ${m.fast}ms / ${m.base}ms / ${m.slow}ms, easing \`${m.ease}\`. Respect prefers-reduced-motion.

## Voice
- Tone: ${k.voice.tone.join(", ") || "clear and warm"}.
- Address the reader in Hebrew, ${ADDRESS[k.voice.address]}.
${k.voice.sample.length ? `- Lines in this voice:\n${k.voice.sample.map((s) => `  - «${s}»`).join("\n")}` : ""}
${k.voice.avoid.length ? `- Never: ${k.voice.avoid.join("; ")}.` : ""}
${k.logoText ? `\n## Logo\nWordmark text: **${k.logoText}** in ${k.fonts.display}. Never redraw or stretch it.\n` : ""}
## Tokens
Import \`brand.css\` (CSS variables and a Tailwind v4 \`@theme\`) and use the tokens. Never hard-code another colour.
`.replace(/\n{3,}/g, "\n\n");
}

/** The block added to the AI's instructions when a brand is selected. */
export function brandPromptBlock(k: BrandKit): string {
  return `## ערכת המותג שנבחרה (חובה)
המשתמש בחר את ערכת המותג הזו. כל פורמט, סקיל, קוד או טקסט שאתה כותב משתמש בה במקום כל פלטה, גופן או טון אחר, והיא גוברת על סקילי עזר וחומרים פנימיים. כתוב בפורמט את קודי הצבע והגופנים האלה במפורש.

${brandMarkdown(k)}`;
}
