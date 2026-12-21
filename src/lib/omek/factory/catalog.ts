/**
 * Skill factory — client-safe catalog (labels, kinds, statuses).
 * No skill text lives here; the text stays on the server.
 */

export const SKILL_KINDS = ["site", "app", "game", "video", "image", "brand", "agent", "course", "other"] as const;
export type SkillKind = (typeof SKILL_KINDS)[number];

export const SKILL_STATUSES = ["draft", "review", "published", "archived"] as const;
export type SkillStatus = (typeof SKILL_STATUSES)[number];

export const SKILL_ACCESS = ["free", "course", "pro"] as const;
export type SkillAccess = (typeof SKILL_ACCESS)[number];

export const SKILL_TOOLS = ["claude_code", "cursor"] as const;
export type SkillTool = (typeof SKILL_TOOLS)[number];

export const SKILL_KIND_LABELS: Record<SkillKind, string> = {
  site: "אתר",
  app: "אפליקציה",
  game: "משחק",
  video: "סרטון",
  image: "תמונות",
  brand: "מותג",
  agent: "סוכן AI",
  course: "לימוד",
  other: "אחר",
};

export const SKILL_STATUS_LABELS: Record<SkillStatus, string> = {
  draft: "טיוטה",
  review: "ממתין לבדיקה",
  published: "פורסם",
  archived: "בארכיון",
};

export const SKILL_ACCESS_LABELS: Record<SkillAccess, string> = {
  free: "חינם",
  course: "קורס",
  pro: "פרו",
};

export const SKILL_TOOL_LABELS: Record<SkillTool, string> = {
  claude_code: "Claude Code",
  cursor: "Cursor",
};

export type SkillDna = {
  colors: string[];
  fonts: string[];
  libraries: string[];
  motion: string[];
  sections: string[];
  rtl: boolean;
  mobile: boolean;
};

export type QualityIssue = { level: "block" | "warn" | "info"; code: string; message: string };
export type QualityReport = {
  score: number;
  checks: { code: string; label: string; ok: boolean; weight: number }[];
  issues: QualityIssue[];
  /** The "10 standard" for the skill's kind: score out of 10 and the pillars still missing. */
  standard?: { kind: string; score: number; missing: string[] };
};

/** What the admin screen gets for a skill (metadata + review data, no delivery watermark). */
export type AdminSkillRow = {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  kind: SkillKind;
  domain: string | null;
  styles: string[];
  tags: string[];
  access: SkillAccess;
  status: SkillStatus;
  source_kind: string;
  source_ref: string | null;
  owner_id: string | null;
  current_version: number;
  quality_score: number;
  quality_report: QualityReport | Record<string, never>;
  created_at: string;
  updated_at: string;
  published_at: string | null;
};

export type ImportResult = {
  file: string;
  ok: boolean;
  slug?: string;
  id?: string;
  title?: string;
  version?: number;
  status?: SkillStatus;
  score?: number;
  duplicate?: boolean;
  issues?: QualityIssue[];
  error?: string;
};

/** Skills a user may save from the builder per calendar month. Max joins later. */
export const BUILDER_MONTHLY: Record<"free" | "course" | "pro" | "admin", number> = {
  free: 1,
  course: 10,
  pro: 40,
  admin: 10_000,
};

/** What the customer screens get for a library skill (never the text). */
export type LibrarySkill = {
  slug: string;
  title: string;
  summary: string | null;
  kind: SkillKind;
  domain: string | null;
  styles: string[];
  version: number;
  quality: number;
  plan: SkillAccess;
  locked: boolean;
};

export type OwnedSkill = { slug: string; title: string; summary: string | null; kind: SkillKind; version: number; quality: number; createdAt: string };
