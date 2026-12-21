import "server-only";
import { createHash } from "crypto";
import type { SkillTool } from "./catalog";
import { splitFrontmatter, type SkillFile } from "./parse";

export type SkillPackage = {
  tool: SkillTool;
  slug: string;
  version: number;
  preview: boolean;
  files: SkillFile[];
  launchPrompt: string;
  install: string[];
};

/** Short, non-reversible licensee mark (the admin maps it back through the audit log). */
export function licenseeMark(userId: string | null): string {
  if (!userId) return "anon";
  const salt = process.env.OMEK_KEY_ENCRYPTION_SECRET || "omek-os";
  return createHash("sha256").update(`${salt}:${userId}`).digest("hex").slice(0, 10);
}

function watermark(md: string, slug: string, version: number, mark: string): string {
  const day = new Date().toISOString().slice(0, 10);
  return `${md.trimEnd()}\n\n<!-- Omek OS · ${slug} v${version} · licensed to ${mark} · ${day} · personal use, do not resell -->\n`;
}

const PREVIEW_LINES = 28;

function previewOf(md: string): string {
  const lines = md.split("\n");
  if (lines.length <= PREVIEW_LINES) return md;
  return `${lines.slice(0, PREVIEW_LINES).join("\n")}\n\n> 🔒 זו תצוגה מקוצרת. הסקיל המלא נפתח במסלול שמתאים לו ב-Omek OS.\n`;
}

/**
 * Lays a skill out for the tool the user builds with.
 * Claude Code: .claude/skills/<slug>/SKILL.md (+ reference files next to it).
 * Cursor: .cursor/rules/<slug>.mdc (+ reference files under .cursor/omek/<slug>/).
 */
export function buildSkillPackage(input: {
  slug: string;
  title: string;
  summary: string | null;
  version: number;
  skillMd: string;
  files: SkillFile[];
  tool: SkillTool;
  userId: string | null;
  preview: boolean;
}): SkillPackage {
  const mark = licenseeMark(input.userId);
  // A launch prompt saved with the skill (builder skills) wins over the generic one.
  const launchFile = input.files.find((f) => f.path === "LAUNCH.md");
  const files = input.files.filter((f) => f.path !== "LAUNCH.md");
  const launch = (tool: SkillTool) => launchFile?.content.trim() || launchPrompt(input.title, input.slug, tool);
  const md = input.preview ? previewOf(input.skillMd) : watermark(input.skillMd, input.slug, input.version, mark);
  const extras = input.preview ? [] : files;
  const desc = (input.summary || input.title).replace(/\s+/g, " ").slice(0, 300);

  if (input.tool === "cursor") {
    const { body } = splitFrontmatter(md);
    const refDir = `.cursor/omek/${input.slug}`;
    const refs = extras.length ? `\n\n## Reference files\n${extras.map((f) => `- @${refDir}/${f.path}`).join("\n")}\n` : "";
    const mdc = `---\ndescription: ${desc}\nglobs:\nalwaysApply: false\n---\n\n${body.trim()}${refs}\n`;
    return {
      tool: "cursor",
      slug: input.slug,
      version: input.version,
      preview: input.preview,
      files: [{ path: `.cursor/rules/${input.slug}.mdc`, content: mdc }, ...extras.map((f) => ({ path: `${refDir}/${f.path}`, content: f.content }))],
      launchPrompt: launch("cursor"),
      install: [
        "שומרים את הקבצים בתיקיית הפרויקט בדיוק בנתיבים שמופיעים כאן.",
        `ב-Cursor פותחים צ'אט חדש במצב Agent, ומצרפים את הכלל ‎@${input.slug}.`,
        "מדביקים את פרומפט הפתיחה ומאשרים שלב אחרי שלב.",
      ],
    };
  }

  const dir = `.claude/skills/${input.slug}`;
  return {
    tool: "claude_code",
    slug: input.slug,
    version: input.version,
    preview: input.preview,
    files: [{ path: `${dir}/SKILL.md`, content: md }, ...extras.map((f) => ({ path: `${dir}/${f.path}`, content: f.content }))],
    launchPrompt: launch("claude_code"),
    install: [
      "שומרים את התיקייה בתוך הפרויקט, בנתיב שמופיע כאן (או ב-~/.claude/skills לכל הפרויקטים).",
      "פותחים Claude Code בתיקיית הפרויקט. הסקיל נטען לבד כשהבקשה מתאימה לו.",
      "מדביקים את פרומפט הפתיחה ומאשרים שלב אחרי שלב.",
    ],
  };
}

function launchPrompt(title: string, slug: string, tool: SkillTool): string {
  const use = tool === "cursor" ? `השתמש בכלל @${slug}` : `השתמש בסקיל ${slug}`;
  return [
    `${use} ("${title}") לאורך כל העבודה.`,
    "לפני שאתה כותב קוד: קרא את הסקיל עד הסוף, וכתוב לי תוכנית קצרה בשלבים, עם מה ייבנה בכל שלב ואיך נבדוק אותו.",
    "שאל אותי עד שלוש שאלות על מה שחסר לך (תחום העסק, תוכן, צבעים, קהל), ואז עבוד שלב אחד בכל פעם.",
    "בסוף כל שלב: הרץ build ובדיקות, בדוק במסך נייד ברוחב 375 פיקסלים, וסמן מול רשימת הבדיקה של הסקיל מה עבר.",
    "אל תכניס מפתחות או סיסמאות לקוד, ואל תמציא לקוחות, מספרים או ביקורות.",
  ].join("\n");
}
