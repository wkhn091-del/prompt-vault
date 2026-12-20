/**
 * Import official/community catalog skills into Academy (Sites packs).
 *   node scripts/import-official-skills-academy.mjs
 *
 * Writes:
 *   src/data/official-skills-academy-courses.json
 *   merges bodies into src/data/sites-bodies.json (keys: osk-<slug>)
 */
import fs from "fs";
import path from "path";

const ROOT = path.resolve(import.meta.dirname, "..");
const skillsRoot = path.join(ROOT, ".cursor", "skills");
const hePath = path.join(ROOT, "src", "data", "official-skills-he.json");
const coursesOut = path.join(
  ROOT,
  "src",
  "data",
  "official-skills-academy-courses.json",
);
const bodiesPath = path.join(ROOT, "src", "data", "sites-bodies.json");
const catalogFolder =
  "https://drive.google.com/drive/folders/1G9qglym6V0CLtI70d3Lz5wih7tM1bFkZ";

const OWNER_META = {
  anthropics: {
    id: "pack-skills-anthropics",
    number: "40",
    title: "מאגר · סקילים Anthropic",
    blurb: "סקילים מ־anthropics/skills — עיצוב, מסמכים, ארטיפקטים ו־Claude Academy.",
  },
  "vercel-labs": {
    id: "pack-skills-vercel",
    number: "41",
    title: "מאגר · סקילים Vercel",
    blurb: "סקילים מ־vercel-labs — React/Next, עיצוב אתרים, פריסה וחיפוש סקילים.",
  },
  openai: {
    id: "pack-skills-openai",
    number: "42",
    title: "מאגר · סקילים OpenAI",
    blurb: "סקילים מ־openai/skills (Codex) — Figma, Notion, אבטחה ופריסה.",
  },
  microsoft: {
    id: "pack-skills-microsoft",
    number: "43",
    title: "מאגר · סקילים Microsoft Azure",
    blurb: "סקילים מ־microsoft/azure-skills — פריסה, אבחון ותכנון בענן.",
  },
  "google-gemini": {
    id: "pack-skills-gemini",
    number: "44",
    title: "מאגר · סקילים Google Gemini",
    blurb: "סקילים מ־google-gemini — פיתוח מול Gemini API ו־CLI.",
  },
  mattpocock: {
    id: "pack-skills-mattpocock",
    number: "45",
    title: "מאגר · סקילים Matt Pocock",
    blurb: "זרימות עבודה לסוכנים — TDD, אפיון, סקירת קוד ומסירה.",
  },
  "open.feishu.cn": {
    id: "pack-skills-lark",
    number: "46",
    title: "מאגר · סקילים Lark / Feishu",
    blurb: "סקילים ל־Lark — מסמכים, יומן, משימות ואוטומציות.",
  },
  other: {
    id: "pack-skills-community",
    number: "47",
    title: "מאגר · סקילים קהילתיים",
    blurb: "HeyGen, Remotion, GenCraft וסקילים קהילתיים נוספים מהקטלוג.",
  },
};

function parseFm(raw) {
  const m = raw.match(/---\s*\n([\s\S]*?)\n---/);
  if (!m) return { name: null };
  const nameMatch = m[1].match(/^name:\s*(.+)$/m);
  let name = nameMatch ? nameMatch[1].trim() : null;
  if (
    name &&
    ((name.startsWith('"') && name.endsWith('"')) ||
      (name.startsWith("'") && name.endsWith("'")))
  ) {
    name = name.slice(1, -1);
  }
  return { name };
}

function ownerFrom(raw, repo, src) {
  const blob = `${repo}\n${src}\n${raw.slice(0, 900)}`;
  const m = blob.match(/github\.com\/([^/\s]+)/i);
  if (m) {
    const o = m[1].toLowerCase();
    if (OWNER_META[o]) return o;
    if (o === "vercel-labs") return "vercel-labs";
  }
  if (/open\.feishu|lark-/i.test(blob)) return "open.feishu.cn";
  if (/mattpocock/i.test(blob)) return "mattpocock";
  if (/anthropics/i.test(blob)) return "anthropics";
  if (/openai/i.test(blob)) return "openai";
  if (/microsoft/i.test(blob)) return "microsoft";
  if (/google-gemini|gemini-skills/i.test(blob)) return "google-gemini";
  if (/vercel-labs/i.test(blob)) return "vercel-labs";
  return "other";
}

function hebrewBody({ title, summary, owner, src, repo, skillMd }) {
  const sourceLine = [owner, repo || src].filter(Boolean).join(" · ");
  return [
    `אתה עובד עם הסקיל «${title}».`,
    `המטרה: ${summary}`,
    "",
    "הדבק את ה־SKILL.md המלא למטה בסוכן (Cursor / Claude Code) רק אחרי שקראת מה הוא עושה.",
    "אל תריץ npx skills add / -g / -y אלא אם ביקשתי במפורש. אל תמציא הוראות שלא כתובות בסקיל.",
    "זה סקיל צד־שלישי מהקטלוג — לא כפתור מובנה של Claude / ChatGPT / Gemini.",
    sourceLine ? `מקור: ${sourceLine}` : null,
    "",
    "---",
    "",
    skillMd.trim(),
    "",
  ]
    .filter((l) => l !== null)
    .join("\n");
}

if (!fs.existsSync(hePath)) {
  console.error(`Missing ${hePath}`);
  process.exit(1);
}

const he = JSON.parse(fs.readFileSync(hePath, "utf8"));
const bodies = JSON.parse(fs.readFileSync(bodiesPath, "utf8"));

for (const key of Object.keys(bodies)) {
  if (key.startsWith("osk-")) delete bodies[key];
}

/** @type {Map<string, any[]>} */
const byOwner = new Map();

for (const dir of fs.readdirSync(skillsRoot)) {
  const skillMdPath = path.join(skillsRoot, dir, "SKILL.md");
  if (!fs.existsSync(skillMdPath)) continue;
  const raw = fs.readFileSync(skillMdPath, "utf8");
  const src = (raw.match(/SOURCE:\s*(\S+)/) || [])[1] || "";
  const repo = (raw.match(/REPO:\s*(\S+)/) || [])[1] || "";
  const { name } = parseFm(raw);
  const skillName = name || dir;
  const owner = ownerFrom(raw, repo, src);
  const heEntry = he[dir] || he[skillName] || {};
  const title =
    heEntry.title ||
    skillName
      .split("-")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
  const summary =
    heEntry.summary ||
    "סקיל לסוכן — ראו את גוף ה־SKILL.md בהעתקה.";
  const id = `osk-${dir}`;
  const href = src || repo || catalogFolder;

  bodies[id] = hebrewBody({
    title,
    summary,
    owner,
    src,
    repo,
    skillMd: raw,
  });

  if (!byOwner.has(owner)) byOwner.set(owner, []);
  byOwner.get(owner).push({
    id,
    title,
    summary,
    href,
    kind: "doc",
    _sort: skillName.toLowerCase(),
  });
}

const courses = [];
for (const owner of Object.keys(OWNER_META)) {
  const steps = (byOwner.get(owner) || [])
    .sort((a, b) => a._sort.localeCompare(b._sort))
    .map(({ _sort, ...s }) => s);
  if (!steps.length) continue;
  const meta = OWNER_META[owner];
  courses.push({
    id: meta.id,
    number: meta.number,
    title: meta.title,
    blurb: meta.blurb,
    folderHref: catalogFolder,
    steps,
  });
}

fs.writeFileSync(coursesOut, `${JSON.stringify(courses, null, 2)}\n`, "utf8");
fs.writeFileSync(bodiesPath, `${JSON.stringify(bodies, null, 2)}\n`, "utf8");

console.log(
  JSON.stringify(
    {
      courses: courses.length,
      steps: courses.reduce((n, c) => n + c.steps.length, 0),
      missingHe: courses
        .flatMap((c) => c.steps)
        .filter((s) => !he[s.id.replace(/^osk-/, "")]).length,
      oskBodies: Object.keys(bodies).filter((k) => k.startsWith("osk-")).length,
      bodiesBytes: fs.statSync(bodiesPath).size,
    },
    null,
    2,
  ),
);
