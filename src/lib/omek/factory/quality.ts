import "server-only";
import type { QualityIssue, QualityReport } from "./catalog";
import type { ParsedSkill } from "./parse";
import { gradeFormat, type StandardKind } from "../standard";

/**
 * Automatic quality score (0–100). It measures whether a skill is something
 * Claude or Cursor can build from: concrete values, a process, a finish line.
 */
export function scoreSkill(p: ParsedSkill, extraIssues: QualityIssue[] = []): QualityReport {
  const text = p.skillMd;
  const len = text.length;
  const headings = (text.match(/^#{2,3}\s/gm) || []).length;
  const concrete = p.dna.colors.length + (text.match(/\b\d+(\.\d+)?(px|rem|em|vh|vw|svh|ms|s)\b/g) || []).length;
  const checks = [
    { code: "frontmatter", label: "שם ותיאור בראש הקובץ", ok: Boolean(p.frontmatter.name && p.frontmatter.description), weight: 15 },
    { code: "length", label: "אורך מספיק לבנייה אמיתית", ok: len >= 1500, weight: 10 },
    { code: "structure", label: "חלוקה לפחות לארבעה חלקים", ok: headings >= 4, weight: 10 },
    { code: "concrete", label: "ערכים מדויקים: צבעים, מידות, זמנים", ok: concrete >= 6, weight: 15 },
    { code: "process", label: "שלבים או רשימה ממוספרת", ok: /^\s*\d+[.)]\s/m.test(text) || /שלב|step/i.test(text), weight: 10 },
    { code: "finish", label: "רשימת בדיקה או הגדרת סיום", ok: /- \[ \]|checklist|בדיק|definition of done|quality|איכות/i.test(text), weight: 15 },
    { code: "stack", label: "טכנולוגיה מוגדרת", ok: p.dna.libraries.length > 0 || /stack|טכנולוג/i.test(text), weight: 10 },
    { code: "mobile", label: "התייחסות לנייד", ok: p.dna.mobile, weight: 10 },
    { code: "clean", label: "בלי מפתחות או פרטים אישיים", ok: !extraIssues.some((i) => i.code === "secrets" || i.code === "contacts"), weight: 5 },
  ];
  const base = Math.min(100, checks.reduce((s, c) => s + (c.ok ? c.weight : 0), 0));
  // 60% build-readiness, 40% the kind's 10-standard pillars.
  const grade = gradeFormat(text, p.kind as StandardKind);
  const score = Math.round(base * 0.6 + grade.score * 4);
  const issues: QualityIssue[] = [...extraIssues];
  if (len > 180_000) issues.push({ level: "warn", code: "huge", message: "הסקיל ארוך מאוד, כדאי לפצל לקבצי עזר" });
  if (!p.slug) issues.push({ level: "warn", code: "slug", message: "לא נמצא שם באנגלית, נוצר שם אוטומטי" });
  for (const c of checks) if (!c.ok && c.code !== "clean") issues.push({ level: "info", code: `missing_${c.code}`, message: `חסר: ${c.label}` });
  for (const m of grade.missing) issues.push({ level: "info", code: "standard_gap", message: `חסר לרמת 10: ${m}` });
  return { score, checks, issues, standard: { kind: grade.kind, score: grade.score, missing: grade.missing } };
}
