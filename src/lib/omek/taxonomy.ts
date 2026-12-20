import type {
  AccessTier,
  AssetKind,
  ProjectType,
  WorkStage,
} from "./types";

export const PROJECT_TYPE_LABELS: Record<ProjectType, string> = {
  landing_page: "דף נחיתה",
  business_site: "אתר עסקי",
  "3d_site": "אתר תלת־ממד",
  game: "משחק",
  app: "אפליקציה",
  video_reels: "וידאו ורילס",
  agent_bot: "סוכן AI",
  sales: "מכירות",
};

export const PROJECT_TYPE_EN: Record<ProjectType, string> = {
  landing_page: "Landing page",
  business_site: "Business site",
  "3d_site": "3D site",
  game: "Game",
  app: "App",
  video_reels: "Video & reels",
  agent_bot: "AI agent",
  sales: "Sales",
};

export const STAGE_LABELS: Record<WorkStage, string> = {
  spec: "אפיון",
  design: "עיצוב",
  build: "בנייה",
  qa: "בדיקה",
  marketing: "שיווק",
  sales: "מכירה",
};

export const TIER_LABELS: Record<AccessTier, string> = {
  free: "חינם",
  course: "קורס",
  pro: "Pro",
  admin: "Admin",
};

export const KIND_LABELS: Record<AssetKind, string> = {
  format: "פורמט",
  skill: "סקיל",
  video: "הדרכה",
  template: "תבנית עסקית",
};

const TIER_RANK: Record<AccessTier, number> = {
  free: 0,
  course: 1,
  pro: 2,
  admin: 3,
};

export function tierRank(t: AccessTier): number {
  return TIER_RANK[t];
}

/** Viewer tier satisfies required tier. */
export function tierAllows(viewer: AccessTier, required: AccessTier): boolean {
  return TIER_RANK[viewer] >= TIER_RANK[required];
}

type Rule = {
  test: RegExp;
  projectTypes?: ProjectType[];
  stages?: WorkStage[];
};

/**
 * Heuristic classification for the existing static catalog.
 * Reads ids/titles only — never rewrites the source data.
 */
const RULES: Rule[] = [
  { test: /landing|נחיתה/i, projectTypes: ["landing_page"], stages: ["build"] },
  { test: /3d|תלת|three|r3f|webgl|ecom-3d/i, projectTypes: ["3d_site"], stages: ["build", "design"] },
  { test: /ecom|איקומרס|shop|חנות/i, projectTypes: ["business_site"], stages: ["build"] },
  { test: /personal|אישי|agency|site-kit|foundations|method$|format-basic|format-one|site-build|אתר/i, projectTypes: ["business_site", "landing_page"], stages: ["build"] },
  { test: /\bui\b|method-ui|pack-design|עיצוב|design|frontend|typograph|color/i, projectTypes: ["landing_page", "business_site"], stages: ["design"] },
  { test: /\bux\b|method-ux|נגיש|access/i, projectTypes: ["landing_page", "business_site", "app"], stages: ["design", "qa"] },
  { test: /motion|אנימציה|animation|scroll|gsap/i, projectTypes: ["landing_page", "business_site", "3d_site"], stages: ["design", "build"] },
  { test: /demo|דימו|דמו/i, projectTypes: ["business_site", "sales"], stages: ["build", "sales"] },
  { test: /pre-sale|filter|סינון|quality|qa|test|בדיק|review|e2e|verify/i, stages: ["qa"] },
  { test: /games?-|unity|unreal|playcanvas|quest|nvidia|game|משחק|pmndrs/i, projectTypes: ["game"], stages: ["build"] },
  { test: /format-app|app|אפליקצי|mobile|expo|capacitor|ios|android/i, projectTypes: ["app"], stages: ["build"] },
  { test: /video|וידאו|reel|רילס|remotion|סרטון|clip/i, projectTypes: ["video_reels"], stages: ["build", "marketing"] },
  { test: /agent|סוכן|claude-agents|bot|בוט|mcp|automation|אוטומציה|workflow|openai|anthropic|gemini|lark|azure/i, projectTypes: ["agent_bot"], stages: ["build"] },
  { test: /marketing|שיווק|seo|content|תוכן|instagram|אינסטגרם|ads/i, projectTypes: ["sales", "business_site"], stages: ["marketing"] },
  { test: /money|כסף|מיסים|price|מחיר|sales|מכיר|לקוח|client|pitch|הצעת/i, projectTypes: ["sales"], stages: ["sales"] },
  { test: /security|אבטח|secure|firewall|env/i, stages: ["qa", "build"] },
  { test: /prompt|פרומפט|spec|אפיון|brief|שאלון|questionnaire/i, stages: ["spec"] },
  { test: /deploy|vercel|פריסה|domain|דומיין|hosting/i, stages: ["build", "qa"] },
];

export function classify(text: string): {
  projectTypes: ProjectType[];
  stages: WorkStage[];
} {
  const pt = new Set<ProjectType>();
  const st = new Set<WorkStage>();
  for (const r of RULES) {
    if (!r.test.test(text)) continue;
    r.projectTypes?.forEach((p) => pt.add(p));
    r.stages?.forEach((s) => st.add(s));
  }
  return { projectTypes: [...pt], stages: [...st] };
}

/** Normalised tokens for search (Hebrew + English, no punctuation). */
export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1);
}
