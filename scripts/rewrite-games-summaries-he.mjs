/**
 * Rewrite games pack card summaries into clear Hebrew (skills-pack style).
 *
 *   node scripts/rewrite-games-summaries-he.mjs
 */
import { readFileSync, writeFileSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const coursesPath = resolve(ROOT, "src/data/games-official-academy-courses.json");
const hePath = resolve(ROOT, "src/data/games-official-summaries-he.json");
const bodies = JSON.parse(
  readFileSync(resolve(ROOT, "src/data/sites-bodies.json"), "utf8"),
);
const courses = JSON.parse(readFileSync(coursesPath, "utf8"));

function extractEn(body) {
  const m = String(body || "").match(/קרא את תיאור הסקיל:\s*([^\n]+)/);
  return m ? m[1].replace(/\s+/g, " ").trim() : "";
}

function humanTitle(raw) {
  const parts = String(raw).split("·").map((s) => s.trim());
  if (parts.length < 2) return raw;
  const engine = parts[0];
  const skill = parts
    .slice(1)
    .join(" · ")
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
  return `${engine} · ${skill}`;
}

function clip(s, n) {
  const t = String(s || "").replace(/\s+/g, " ").trim();
  if (t.length <= n) return t;
  return t.slice(0, n - 1).replace(/\s+\S*$/, "") + "…";
}

function purposeFromEn(en) {
  // Prefer the lead sentence before "Use when / Make sure…"
  let lead = en
    .replace(
      /\s*(?:Make sure to use this skill when|Use this skill when|Use when|Use for|Use before|Use as|Trigger when|Load before|Don't use|Do not use|Not for|SKIP for|Skip for|Concrete triggers:|Build paths?:)[\s\S]*$/i,
      "",
    )
    .trim();
  const m = lead.match(/^(.+?[.!?])(?:\s|$)/);
  lead = (m ? m[1] : lead).replace(/[.]\s*$/, "").trim();
  return clip(lead, 120);
}

function whenFromEn(en) {
  const m = en.match(
    /(?:Make sure to use this skill when|Use this skill when|Use when|Use for|Use before|Trigger when)\s+(.+?)(?:\.\s|\.\s*Not|\.\s*Build|\.\s*For|\.\s*SKIP|\.\s*Skip|\.\s*Don't|\.\s*Do not|$)/i,
  );
  if (!m) return "";
  let w = m[1]
    .replace(/^the user (?:asks?|wants?|needs?) (?:to |for |about )?/i, "")
    .replace(/^asked to\b/i, "")
    .trim();
  return clip(w, 80);
}

/**
 * Produce a readable Hebrew card blurb.
 * We keep Latin product names and translate the framing into Hebrew.
 */
function heSummary(id, title, en) {
  const engine = title.split("·")[0].trim() || "המנוע";
  const label = title.split("·").slice(1).join(" ").trim() || title;

  if (!en) {
    return `סקיל רשמי ב־${engine} ל־«${label}». עובדים לפי ה־SKILL.md — בלי להמציא שלבים.`;
  }

  // PlayCanvas-style: description is mostly "Use when…"
  if (/^(Use when|Use this skill when|Use before|Use as)\b/i.test(en)) {
    const w = whenFromEn(en) || clip(en.replace(/^Use (?:this skill )?when\b/i, "").replace(/^Use before\b/i, "").replace(/^Use as\b/i, ""), 110);
    return clip(`«${label}» ב־${engine} — מתאים כשצריך: ${w}.`, 170);
  }

  const purpose = purposeFromEn(en);
  const when = whenFromEn(en);

  // Verb framing in Hebrew + keep English purpose noun-phrase (readable bilingual cards)
  const frames = [
    [/^Builds and operates\b/i, "בונה ומפעיל"],
    [/^Builds\b/i, "בונה"],
    [/^Build\b/i, "בונה"],
    [/^Creates and fixes\b/i, "יוצר ומתקן"],
    [/^Creates, edits, and explains\b/i, "יוצר, עורך ומסביר"],
    [/^Creates\b/i, "יוצר"],
    [/^Create\b/i, "יוצר"],
    [/^Sets up, diagnoses, and fixes\b/i, "מגדיר, מאבחן ומתקן"],
    [/^Sets up and configures\b/i, "מגדיר"],
    [/^Sets up\b/i, "מגדיר"],
    [/^Set up\b/i, "מגדיר"],
    [/^Diagnoses and fixes\b/i, "מאבחן ומתקן"],
    [/^Diagnose and optimize\b/i, "מאבחן ומייעל"],
    [/^Configures?\b/i, "מגדיר"],
    [/^Implements, configures, and debugs\b/i, "מיישם, מגדיר ומדבג"],
    [/^Implements?\b/i, "מיישם"],
    [/^Integrates?\b/i, "משלב"],
    [/^Generates?\b/i, "מייצר"],
    [/^Measure or improve\b/i, "מודד או משפר"],
    [/^Measures?\b/i, "מודד"],
    [/^Authoring guide and full API reference for\b/i, "מדריך ו־API עבור"],
    [/^Authoring guide for\b/i, "מדריך כתיבה עבור"],
    [/^Authoring reference for\b/i, "מדריך עריכה עבור"],
    [/^Usage guide for\b/i, "מדריך שימוש עבור"],
    [/^Index of\b/i, "אינדקס של"],
    [/^Makes\b/i, "מכין"],
    [/^Guides?\b/i, "מדריך"],
    [/^Helps?\b/i, "עוזר עם"],
    [/^Optimizes?\b/i, "מייעל"],
    [/^Debugs?\b/i, "מדבג"],
    [/^Validates?\b/i, "מאמת"],
    [/^Imports and optimizes\b/i, "מייבא ומייעל"],
    [/^Imports and configures\b/i, "מייבא ומגדיר"],
    [/^Imports?\b/i, "מייבא"],
    [/^Exports?\b/i, "מייצא"],
    [/^Reviews?\b/i, "סוקר"],
    [/^Analyzes, documents, and maintains\b/i, "מנתח, מתעד ומתחזק"],
    [/^Analyzes?\b/i, "מנתח"],
    [/^Adds and configures\b/i, "מוסיף ומגדיר"],
    [/^Adds?\b/i, "מוסיף"],
    [/^Edits?\b/i, "עורך"],
    [/^Manages?\b/i, "מנהל"],
    [/^Plans, executes, and troubleshoots\b/i, "מתכנן ומבצע מיגרציה של"],
    [/^Routes?\b/i, "מנתב"],
    [/^Controls?\b/i, "שולט ב־"],
    [/^Upgrades?\b/i, "משדרג"],
    [/^Scaffolds?\b/i, "מקים שלד ל־"],
    [/^Profiles?\b/i, "מפרופיל"],
    [/^Ensures?\b/i, "מוודא"],
    [/^Drive\b/i, "מפעיל"],
    [/^Provides?\b/i, "מספק"],
    [/^Look up\b/i, "בודק בתיעוד של"],
    [/^Find\b/i, "מוצא"],
    [/^Choose\b/i, "בוחר"],
    [/^Connect\b/i, "מחבר"],
    [/^Coordinate\b/i, "מתאם"],
    [/^Mod or remaster\b/i, "מעצב מוד/רימסטר ל־"],
    [/^Segments?\b/i, "מחלק"],
    [/^Runs?\b/i, "מריץ"],
    [/^Audits?\b/i, "מבצע ביקורת על"],
    [/^MANDATORY pre-flight check\b/i, "בדיקת חובה לפני עבודה על"],
  ];

  let verb = "";
  let rest = purpose;
  for (const [re, heVerb] of frames) {
    if (re.test(purpose)) {
      verb = heVerb;
      rest = purpose.replace(re, "").replace(/^[\s,:—-]+/, "").trim();
      break;
    }
  }

  let out;
  if (verb) {
    out = rest ? `${verb} ${rest}` : `${verb} ${label}`;
  } else {
    out = `«${label}» ב־${engine}: ${purpose}`;
  }
  if (when) out += `. מתי: ${when}`;
  else out += ".";
  return clip(out.replace(/\s+/g, " ").trim(), 170);
}

const heMap = {};
let updated = 0;

for (const course of courses) {
  for (const step of course.steps || []) {
    step.title = humanTitle(step.title);
    const en = extractEn(bodies[step.id] || "");
    const next = heSummary(step.id, step.title, en);
    heMap[step.id] = next;
    if (step.summary !== next) updated++;
    step.summary = next;
  }
}

writeFileSync(coursesPath, JSON.stringify(courses, null, 2) + "\n", "utf8");
writeFileSync(hePath, JSON.stringify(heMap, null, 2) + "\n", "utf8");

const all = courses.flatMap((c) => c.steps);
const withHe = all.filter((s) => /[א-ת]/.test(s.summary)).length;
const leadDots = all.filter((s) => /^\s*[.…]/.test(s.summary)).length;

console.log({ updated, total: all.length, withHebrew: withHe, leadDots });
console.log("\nUnity:");
for (const s of courses[0].steps.slice(4, 12)) {
  console.log("-", s.title);
  console.log(" ", s.summary);
}
console.log("\nMeta:");
for (const s of courses[1].steps.slice(0, 4)) {
  console.log("-", s.title);
  console.log(" ", s.summary);
}
console.log("\nPlayCanvas:");
for (const s of courses[2].steps.slice(0, 4)) {
  console.log("-", s.title);
  console.log(" ", s.summary);
}
