import "server-only";
import type { SkillDna, SkillKind } from "./catalog";

export type SkillFile = { path: string; content: string };

export type ParsedSkill = {
  slug: string;
  title: string;
  summary: string;
  kind: SkillKind;
  domain: string | null;
  styles: string[];
  tags: string[];
  skillMd: string;
  files: SkillFile[];
  dna: SkillDna;
  atoms: { kind: string; title: string; body: string; tags: string[] }[];
  frontmatter: Record<string, string>;
};

/** Google Drive / Docs exports escape markdown (`\#`, `\---`, `\*\*`). Undo that. */
export function unescapeMarkdown(text: string): string {
  const escapes = (text.match(/\\[#*_`\-[\]()<>!|~.+=>{}]/g) || []).length;
  let out = text.replace(/\r\n?/g, "\n");
  if (escapes > 5) out = out.replace(/\\([#*_`\-[\]()<>!|~.+={}>&])/g, "$1");
  // Trailing double spaces that Docs adds as line breaks.
  out = out.replace(/[ \t]+\n/g, "\n");
  return out.replace(/^\uFEFF/, "").trim() + "\n";
}

export function splitFrontmatter(md: string): { fm: Record<string, string>; body: string } {
  const m = md.match(/^---\s*\n([\s\S]*?)\n---\s*\n?/);
  if (!m) return { fm: {}, body: md };
  const fm: Record<string, string> = {};
  let key = "";
  for (const line of m[1].split("\n")) {
    const kv = line.match(/^([A-Za-z_][\w-]*)\s*:\s*(.*)$/);
    if (kv) {
      key = kv[1].toLowerCase();
      fm[key] = kv[2].replace(/^["'>|]\s*|["']$/g, "").trim();
    } else if (key && /^\s+\S/.test(line)) {
      fm[key] = `${fm[key]} ${line.trim()}`.trim();
    }
  }
  return { fm, body: md.slice(m[0].length) };
}

const HEB: Record<string, string> = {
  א: "a", ב: "b", ג: "g", ד: "d", ה: "h", ו: "v", ז: "z", ח: "ch", ט: "t", י: "y", כ: "k", ך: "k", ל: "l",
  מ: "m", ם: "m", נ: "n", ן: "n", ס: "s", ע: "a", פ: "p", ף: "f", צ: "tz", ץ: "tz", ק: "k", ר: "r", ש: "sh", ת: "t",
};

export function slugify(input: string): string {
  const s = input
    .toLowerCase()
    .replace(/[\u0591-\u05C7]/g, "")
    .replace(/[א-ת]/g, (c) => HEB[c] ?? "")
    .replace(/\.(md|txt|skill|mdc)$/i, "")
    .replace(/(^|[-_ ])skill$/i, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70)
    .replace(/-+$/g, "");
  return s.length >= 2 ? s : "";
}

const KIND_RULES: [SkillKind, RegExp][] = [
  ["video", /סרטון|וידאו|\bvideo\b|\bmp4\b|remotion|\breel\b|ריל|explainer|narrat|timeline|render frame/i],
  ["game", /משחק|\bgame\b|three\.js physics|rapier|cannon-es|\bphaser\b|battle royale|racing|\bfps\b/i],
  ["brand", /brand (kit|book|identity)|מיתוג|זהות מותג|brand guide/i],
  ["image", /\bimage generation\b|יצירת תמונות|midjourney|imagen|photo ?shoot/i],
  ["agent", /\bagent\b|סוכן|\bmcp server\b|tool calling|automation bot|בוט/i],
  ["course", /שיעור|לימוד|\blessons?\b|מצגת לימוד|\bexams?\b|learning (app|site|journey)/i],
  ["app", /אפליקציה|\bapp\b|dashboard|crm|לידים|\bsaas\b|admin panel/i],
];

const DOMAIN_RULES: [string, RegExp][] = [
  ["clinics", /קליניק|clinic|רופא|dentist|שיניים|טיפול|therapy|פיזיותרפ/i],
  ["barbershop", /מספרה|barber|salon|סלון|beauty|tattoo|grooming|ציפורניים|nails/i],
  ["food", /מאפ|bakery|baker|cakes?\b|עוג|קונדיטור|patisserie|chocolat/i],
  ["drinks", /משקאות|\bwines?\b|\bspirits\b|drinks|cocktail|יין/i],
  ["real-estate", /נדל"?ן|real estate|realtor|דירות/i],
  ["restaurants", /מסעד|restaurant|קפה|cafe|תפריט|\bmenu\b/i],
  ["law", /עורך דין|עורכי דין|law firm|lawyer|משפט/i],
  ["games", /משחק|\bgames?\b|arcade|racer|shooter/i],
  ["fitness", /כושר|fitness|gym|אימון|יוגה|pilates/i],
  ["ecommerce", /חנות|e-?commerce|shop|cart|עגלה|מוצרים|checkout|d2c|direct to consumers?|product launch|השקת מוצר/i],
  ["crm", /לידים|leads?\b|crm/i],
  ["studio", /סטודיו|studio|agency|סוכנות/i],
  ["education", /לימוד|education|קורס|course|lesson/i],
  ["marketing", /שיווק|marketing|ads?\b|קמפיין|campaign/i],
  ["events", /אירוע|event|wedding|חתונ/i],
];

const STYLE_RULES: [string, RegExp][] = [
  ["dark", /\bdark\b|כהה|שחור|abyss|navy|#0[0-9a-f]{5}\b/i],
  ["luxury", /luxury|יוקר|premium|פרימיום|gold|זהב|champagne/i],
  ["cinematic", /cinematic|קולנוע|dramatic|immersive/i],
  ["minimal", /minimal|מינימל|clean|נקי/i],
  ["3d", /three\.js|webgl|\bthree\b|r3f|תלת[- ]?ממד|\b3d\b/i],
  ["playful", /playful|שובב|cartoon|kids|ילדים/i],
  ["editorial", /editorial|serif|frank ruhl|מגזין/i],
  ["warm", /\bwarm\b|חם|cream|קרם|sand/i],
];

const LIBS: [string, RegExp][] = [
  ["Next.js", /next\.?js|app router/i],
  ["React", /\breact\b/i],
  ["Tailwind", /tailwind/i],
  ["GSAP", /\bgsap\b|scrolltrigger/i],
  ["Lenis", /\blenis\b/i],
  ["Framer Motion", /framer[- ]motion|motion\/react/i],
  ["three.js", /three\.js|\bthree\b|webgl/i],
  ["React Three Fiber", /react[- ]three[- ]fiber|\br3f\b|@react-three/i],
  ["Supabase", /supabase/i],
  ["Sanity", /\bsanity\b/i],
  ["Remotion", /remotion/i],
  ["Puppeteer", /puppeteer|playwright/i],
  ["Zod", /\bzod\b/i],
  ["Phaser", /\bphaser\b/i],
  ["Rapier", /\brapier\b/i],
];

const ATOM_RULES: [string, RegExp][] = [
  ["tokens", /token|צבע|colou?r|palette|טיפוגרפ|typograph|font|פונט|radii|shadow|spacing|ריווח/i],
  ["hero", /hero|פתיח|first screen|מסך ראשון/i],
  ["motion", /motion|אנימצי|animation|scroll|גלילה|transition|מעבר/i],
  ["components", /component|רכיב|button|כפתור|card|כרטיס|cta/i],
  ["layout", /layout|פריסה|grid|section|סקשן|structure|מבנה/i],
  ["copy", /copy|קופי|voice|טון|text|ניסוח/i],
  ["media", /image|תמונ|media|video|וידאו|audio|סאונד|music/i],
  ["rtl", /rtl|עברית|hebrew/i],
  ["engineering", /engineering|stack|טכנולוג|performance|ביצועים|security|אבטחה|deploy|test/i],
  ["qa", /checklist|בדיק|quality|איכות|definition of done|do and don't|עשה ואל תעשה/i],
  ["flow", /step|שלב|workflow|תהליך|pipeline/i],
];

function uniq<T>(xs: T[]): T[] {
  return Array.from(new Set(xs));
}

function pick(text: string, rules: [string, RegExp][], max: number): string[] {
  return rules.filter(([, re]) => re.test(text)).map(([k]) => k).slice(0, max);
}

export function extractDna(text: string): SkillDna {
  const colors = uniq((text.match(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![0-9a-fA-F])/g) || []).map((c) => c.toLowerCase())).slice(0, 24);
  const fontHits = text.match(/\b(Frank[_ ]Ruhl[_ ]Libre|Heebo|Rubik|Assistant|Inter|Varela Round|Secular One|Suez One|Playfair Display|Cormorant|Bellefair|Amatic SC|Noto (Sans|Serif) Hebrew|Open Sans|Poppins|Montserrat|Space Grotesk|Manrope|Alef|David Libre|Karantina|Fredoka|Geist)\b/gi) || [];
  const fonts = uniq(fontHits.map((f) => f.replace(/_/g, " "))).slice(0, 8);
  const libraries = LIBS.filter(([, re]) => re.test(text)).map(([k]) => k);
  const motion = uniq(
    (text.match(/cubic-bezier\([^)]{5,40}\)|\b\d{2,4}ms\b|scrub|stagger|parallax|ScrollTrigger|word[- ]by[- ]word|pin(ned)?\b/gi) || []).map((m) => m.toLowerCase()),
  ).slice(0, 16);
  const sections = (text.match(/^#{2,3}\s+(.+)$/gm) || []).map((h) => h.replace(/^#+\s+/, "").replace(/[*`]/g, "").trim()).slice(0, 40);
  return {
    colors,
    fonts,
    libraries,
    motion,
    sections,
    rtl: /\brtl\b|dir="rtl"|עברית|hebrew/i.test(text),
    mobile: /mobile|נייד|375px|responsive|touch|טלפון/i.test(text),
  };
}

export function extractAtoms(body: string): ParsedSkill["atoms"] {
  const parts = body.split(/^(?=#{2,3}\s)/m);
  const atoms: ParsedSkill["atoms"] = [];
  for (const part of parts) {
    const h = part.match(/^#{2,3}\s+(.+)$/m);
    if (!h) continue;
    const title = h[1].replace(/[*`]/g, "").trim().slice(0, 140);
    const text = part.slice(h[0].length).trim();
    if (text.length < 80) continue;
    const kind = ATOM_RULES.find(([, re]) => re.test(title))?.[0] ?? "section";
    atoms.push({ kind, title, body: text.slice(0, 6000), tags: pick(`${title}\n${text}`, STYLE_RULES, 4) });
    if (atoms.length >= 60) break;
  }
  return atoms;
}

const TEXT_EXT = /\.(md|mdc|txt|json|ya?ml|js|mjs|cjs|ts|tsx|jsx|css|html|svg|sh|py|toml)$/i;
export function isTextPath(path: string): boolean {
  return TEXT_EXT.test(path);
}

/**
 * Parse one skill from its files. `main` is SKILL.md (or the only .md file);
 * `extras` are reference files that travel with it (scripts, references).
 */
export function parseSkill(input: { fileName: string; main: string; extras?: SkillFile[] }): ParsedSkill {
  const md = unescapeMarkdown(input.main);
  const { fm, body } = splitFrontmatter(md);
  const h1 = body.match(/^#\s+(.+)$/m)?.[1]?.replace(/[*`]/g, "").trim();
  const title = (h1 || fm.name || input.fileName.replace(/\.[a-z]+$/i, "")).slice(0, 140);
  const firstPara = body
    .replace(/^#.*$/gm, "")
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .find((p) => p.length > 40 && !p.startsWith("|") && !p.startsWith("```"));
  const summary = (fm.description || firstPara || title).replace(/\s+/g, " ").slice(0, 400);

  const slug =
    slugify(fm.name || "") ||
    slugify(input.fileName.replace(/(^|\/)SKILL\.md$/i, "")) ||
    slugify(title) ||
    "";

  const all = `${title}\n${summary}\n${body}`;
  const head = `${title}\n${summary}\n${input.fileName}`;
  const KINDS: SkillKind[] = ["site", "app", "game", "video", "image", "brand", "agent", "course", "other"];
  const fmKind = (fm.kind || "").trim().toLowerCase() as SkillKind;
  // An explicit `kind:` in the frontmatter wins over the keyword guess.
  const kind = (KINDS.includes(fmKind) ? fmKind : null) ?? (KIND_RULES.find(([, re]) => re.test(head))?.[0] ?? KIND_RULES.find(([, re]) => re.test(all.slice(0, 4000)))?.[0] ?? "site") as SkillKind;
  // The domain with the most hits in the title, name and summary wins; ties keep list order.
  const domain =
    DOMAIN_RULES.map(([d, re]) => ({ d, n: (head.match(new RegExp(re.source, "gi")) || []).length }))
      .filter((x) => x.n > 0)
      .sort((a, b) => b.n - a.n)[0]?.d ?? null;
  const styles = pick(all.slice(0, 20000), STYLE_RULES, 5);
  const dna = extractDna(md);
  const tags = uniq([kind, ...(domain ? [domain] : []), ...styles, ...dna.libraries.slice(0, 5).map((l) => l.toLowerCase())]).slice(0, 12);

  const extras = (input.extras || [])
    .filter((f) => isTextPath(f.path))
    .map((f) => ({ path: f.path.replace(/^\/+/, ""), content: f.path.endsWith(".md") ? unescapeMarkdown(f.content) : f.content }));

  const normalized = Object.keys(fm).length ? md : `---\nname: ${slug || "skill"}\ndescription: ${summary.replace(/\n/g, " ")}\n---\n\n${md}`;

  return {
    slug,
    title,
    summary,
    kind,
    domain,
    styles,
    tags,
    skillMd: normalized,
    files: extras,
    dna,
    atoms: extractAtoms(body),
    frontmatter: fm,
  };
}
