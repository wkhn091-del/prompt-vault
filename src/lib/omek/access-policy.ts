import type { AccessTier } from "./types";

/**
 * Access policy for the existing catalog (read-only mapping by pack id).
 * free  = open taste · course = what a course student gets · pro = everything.
 * Edit here to move a whole pack between tiers — source data stays untouched.
 */
const FREE_PACKS = new Set([
  "foundations",
  "prompt-how",
  "prompt-noam",
  "format-basic",
  "format-one-basic",
]);
const COURSE_PACKS = new Set([
  "site-build-formats",
  "format-personal",
  "ui",
  "ux",
  "motion",
  "demo",
  "landing",
  "ecom-classic",
  "pre-sale",
  "assets",
  "method-formats",
  "method-motion",
  "method-ui",
  "method-ux",
  "method-demo",
  "method-landing",
  "method-ecom-3d",
  "method-ecom-t1",
  "method-filter",
  "pack-skills-anthropics",
  "pack-skills-vercel",
  "pack-skills-openai",
  "pack-skills-microsoft",
  "pack-skills-gemini",
  "pack-skills-mattpocock",
  "pack-skills-lark",
  "pack-skills-community",
]);

export function packAccess(courseId: string): AccessTier {
  if (FREE_PACKS.has(courseId)) return "free";
  if (COURSE_PACKS.has(courseId)) return "course";
  return "pro";
}


/** Catalog id of a /websites step — same ids the unified index and /api/os/asset use. */
export function siteStepAssetId(courseId: string, stepId: string): string {
  const prefix = courseId.startsWith("pack-skills-") || courseId.startsWith("pack-games-") ? "skl" : "fmt";
  return `${prefix}:${courseId}:${stepId}`;
}
