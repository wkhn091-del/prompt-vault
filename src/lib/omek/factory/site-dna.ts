import "server-only";
import type { RepoFile } from "./site-select";

export type SiteDna = {
  name: string;
  stack: string[];
  colors: { hex: string; count: number }[];
  cssVars: { name: string; value: string }[];
  fonts: string[];
  easings: string[];
  durations: string[];
  keyframes: string[];
  sections: string[];
  headings: string[];
  rtl: boolean;
  docs: { path: string; text: string }[];
  code: { path: string; text: string }[];
};

const STACK: [string, RegExp][] = [
  ["Next.js", /^next$/],
  ["React", /^react$/],
  ["Vite", /^vite$/],
  ["Tailwind CSS", /^tailwindcss$/],
  ["GSAP", /^gsap$/],
  ["Lenis", /^(lenis|@studio-freight\/lenis)$/],
  ["Motion (Framer)", /^(motion|framer-motion)$/],
  ["three.js", /^three$/],
  ["React Three Fiber", /^@react-three\/fiber$/],
  ["drei", /^@react-three\/drei$/],
  ["Rapier", /^@(dimforge|react-three)\/rapier/],
  ["Sanity", /^(sanity|next-sanity)$/],
  ["next-intl", /^next-intl$/],
  ["Supabase", /^@supabase\/supabase-js$/],
  ["Zustand", /^zustand$/],
  ["Stripe", /^(stripe|@stripe\/stripe-js)$/],
  ["Prisma", /^(prisma|@prisma\/client)$/],
  ["Express", /^express$/],
  ["Zod", /^zod$/],
  ["Playwright", /^@playwright\/test$/],
  ["Vitest", /^vitest$/],
  ["Remotion", /^remotion$/],
];

const WRAPPERS = new Set(["Fragment", "Suspense", "Link", "Image", "Script", "Head", "Html", "Body", "Main", "Providers", "MotionProvider", "Analytics", "ErrorBoundary", "NextIntlClientProvider"]);

const DOC_BUDGET: [RegExp, number][] = [
  [/design[-_ ]?tokens?\.md$/i, 9000],
  [/motion[-_ ]?map\.md$/i, 8000],
  [/(art[-_ ]?direction|design[-_ ]?directions?|brand[-_ ]?book|style[-_ ]?guide)/i, 6000],
  [/PROJECT_BRIEF\.md$/i, 5000],
  [/(copy[-_ ]?deck|microcopy)/i, 3000],
  [/(3d|three|3D_PIPELINE)/i, 3000],
  [/\.md$/i, 2000],
];

function top<T>(m: Map<T, number>, n: number): { key: T; count: number }[] {
  return Array.from(m.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([key, count]) => ({ key, count }));
}

export function extractSiteDna(name: string, files: RepoFile[]): SiteDna {
  const css = files.filter((f) => /\.(css|scss)$/i.test(f.path) || /tailwind\.config/i.test(f.path));
  const docs = files.filter((f) => /\.md$/i.test(f.path));
  const code = files.filter((f) => /\.(tsx|jsx|ts|js|html)$/i.test(f.path) && !/tailwind\.config/i.test(f.path));
  const pkg = files.find((f) => /(^|\/)package\.json$/i.test(f.path));

  let stack: string[] = [];
  if (pkg) {
    try {
      const p = JSON.parse(pkg.content) as { dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
      const deps = Object.keys({ ...(p.dependencies || {}), ...(p.devDependencies || {}) });
      stack = STACK.filter(([, re]) => deps.some((d) => re.test(d))).map(([label]) => label);
    } catch {
      /* broken package.json */
    }
  }

  const tokenText = [...css, ...docs.filter((d) => /token|direction|brand|style/i.test(d.path))].map((f) => f.content).join("\n");
  const colorCount = new Map<string, number>();
  for (const m of tokenText.matchAll(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![0-9a-fA-F])/g)) {
    const hex = m[0].toLowerCase();
    colorCount.set(hex, (colorCount.get(hex) || 0) + 1);
  }

  const cssVars: { name: string; value: string }[] = [];
  const seenVar = new Set<string>();
  for (const f of css) {
    for (const m of f.content.matchAll(/--([a-z][\w-]{1,40})\s*:\s*([^;{}]{1,160});/gi)) {
      const v = m[2].replace(/\s+/g, " ").trim();
      if (seenVar.has(m[1]) || /^var\(/.test(v) && !/,/.test(v)) continue;
      if (!/(#|rgb|hsl|oklch|color-mix|cubic-bezier|\d(ms|s|px|rem|em|vh|vw)\b|font|shadow|radius|ease)/i.test(`${m[1]} ${v}`)) continue;
      seenVar.add(m[1]);
      cssVars.push({ name: `--${m[1]}`, value: v });
      if (cssVars.length >= 70) break;
    }
  }

  const all = files.map((f) => f.content).join("\n");
  const fontSet = new Set<string>();
  for (const m of all.matchAll(/import\s*\{([^}]+)\}\s*from\s*["']next\/font\/google["']/g)) {
    for (const f of m[1].split(",")) {
      const n = f.trim().split(/\s+as\s+/)[0].replace(/_/g, " ");
      if (n) fontSet.add(n);
    }
  }
  for (const m of all.matchAll(/\b(Frank Ruhl Libre|Heebo|Rubik|Assistant|IBM Plex Sans Hebrew|IBM Plex Mono|Inter|Varela Round|Secular One|Suez One|Playfair Display|Cormorant(?: Garamond)?|Bellefair|Amatic SC|Noto (?:Sans|Serif) Hebrew|Poppins|Montserrat|Space Grotesk|Manrope|Alef|David Libre|Karantina|Fredoka|Geist(?: Mono)?|Syne|Fraunces|DM Sans|Outfit)\b/g)) {
    fontSet.add(m[1]);
  }

  const easeCount = new Map<string, number>();
  for (const m of all.matchAll(/cubic-bezier\(\s*[-\d.]+\s*,\s*[-\d.]+\s*,\s*[-\d.]+\s*,\s*[-\d.]+\s*\)/g)) {
    const k = m[0].replace(/\s+/g, "");
    easeCount.set(k, (easeCount.get(k) || 0) + 1);
  }
  const durCount = new Map<string, number>();
  for (const m of [...css.map((f) => f.content), ...docs.map((d) => d.content)].join("\n").matchAll(/\b\d{2,4}ms\b/g)) {
    durCount.set(m[0], (durCount.get(m[0]) || 0) + 1);
  }
  const keyframes = Array.from(new Set(Array.from(all.matchAll(/@keyframes\s+([\w-]+)/g)).map((m) => m[1]))).slice(0, 20);

  // Section order from the home page: capitalised JSX tags, in order, once each.
  const page = code.find((f) => /app\/(\[locale\]\/)?page\.(tsx|jsx)$/i.test(f.path)) || code.find((f) => /App\.(tsx|jsx)$/i.test(f.path));
  const sections: string[] = [];
  if (page) {
    for (const m of page.content.matchAll(/<([A-Z][A-Za-z0-9]+)[\s/>]/g)) {
      if (!WRAPPERS.has(m[1]) && !sections.includes(m[1])) sections.push(m[1]);
    }
  }

  const headings: string[] = [];
  for (const f of code) {
    for (const m of f.content.matchAll(/>\s*([^<>{}\n]*[\u0590-\u05FF][^<>{}\n]{2,90})\s*</g)) {
      const t = m[1].trim();
      if (t.length >= 4 && !headings.includes(t)) headings.push(t);
      if (headings.length >= 16) break;
    }
    if (headings.length >= 16) break;
  }

  const docExcerpts = docs.map((d) => {
    const budget = DOC_BUDGET.find(([re]) => re.test(d.path))?.[1] ?? 1500;
    return { path: d.path, text: d.content.slice(0, budget) };
  });
  const codeExcerpts = [...css.slice(0, 3), ...code.filter((f) => /hero/i.test(f.path)).slice(0, 2), ...(page ? [page] : [])]
    .filter((f, i, arr) => arr.indexOf(f) === i)
    .map((f) => ({ path: f.path, text: f.content.slice(0, /\.css$/i.test(f.path) ? 7000 : 3500) }));

  return {
    name,
    stack,
    colors: top(colorCount, 18).map(({ key, count }) => ({ hex: key, count })),
    cssVars,
    fonts: Array.from(fontSet).slice(0, 8),
    easings: top(easeCount, 6).map((x) => x.key),
    durations: top(durCount, 8).map((x) => x.key),
    keyframes,
    sections: sections.slice(0, 24),
    headings,
    rtl: /dir=["']rtl["']|lang=["']he["']|\brtl\b/i.test(all),
    docs: docExcerpts,
    code: codeExcerpts,
  };
}

/** A compact, budgeted brief of one site for the skill writer. */
export function dnaBrief(d: SiteDna, budget = 40_000): string {
  const head = [
    `# Source site: ${d.name}`,
    `- Stack: ${d.stack.join(", ") || "unknown"}`,
    `- RTL / Hebrew: ${d.rtl ? "yes" : "no"}`,
    `- Fonts: ${d.fonts.join(", ") || "not found"}`,
    `- Colours by frequency: ${d.colors.map((c) => `${c.hex}×${c.count}`).join(", ") || "none"}`,
    `- Easings: ${d.easings.join(" | ") || "none"}`,
    `- Durations: ${d.durations.join(", ") || "none"}`,
    `- Keyframes: ${d.keyframes.join(", ") || "none"}`,
    `- Home page section order: ${d.sections.join(" → ") || "unknown"}`,
    `- Hebrew copy samples: ${d.headings.slice(0, 10).map((h) => `"${h}"`).join(" · ") || "none"}`,
    "",
    "## CSS custom properties",
    ...d.cssVars.map((v) => `${v.name}: ${v.value}`),
  ].join("\n");
  let out = head;
  for (const doc of d.docs) {
    const chunk = `\n\n## Doc: ${doc.path}\n${doc.text}`;
    if (out.length + chunk.length > budget) break;
    out += chunk;
  }
  for (const c of d.code) {
    const chunk = `\n\n## Code: ${c.path}\n\`\`\`\n${c.text}\n\`\`\``;
    if (out.length + chunk.length > budget) break;
    out += chunk;
  }
  return out;
}

/** Short card for the admin screen (no source text). */
export function dnaCard(d: SiteDna) {
  return {
    name: d.name,
    stack: d.stack,
    colors: d.colors.slice(0, 12).map((c) => c.hex),
    fonts: d.fonts,
    easings: d.easings.slice(0, 3),
    sections: d.sections.slice(0, 14),
    rtl: d.rtl,
    docs: d.docs.map((x) => x.path),
    vars: d.cssVars.length,
  };
}
