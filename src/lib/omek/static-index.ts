import "server-only";
import lessons from "@/data/omek-lessons.json";
import {
  ACADEMY_COURSES,
  type AcademyCourse,
  type SiteItem,
} from "@/lib/sites-library";
import { getSiteCopyText, isCopyableScript } from "@/lib/sites-bodies";
import { TOOL_CATEGORIES, type ToolItem } from "@/lib/tools-arsenal";
import { getToolCopyText, hasToolBody } from "@/lib/tools-bodies";
import { BUSINESS_TEMPLATES } from "./business-templates";
import { packAccess } from "./access-policy";
import { classify, tokenize } from "./taxonomy";
import type {
  AssetKind,
  ProjectType,
  VaultAsset,
  WorkStage,
} from "./types";

type LessonRow = {
  id: string;
  courseId: string;
  courseTitle: string;
  moduleId: string;
  title: string;
  lead: string;
  stageTitles: string[];
  stageCount: number;
  academyPath: string;
};

function packKind(course: AcademyCourse): AssetKind {
  if (course.id.startsWith("pack-skills-") || course.id.startsWith("pack-games-")) {
    return "skill";
  }
  return "format";
}

/** Pack-level defaults that the heuristic can miss. */
const PACK_HINTS: Record<string, { projectTypes?: ProjectType[]; stages?: WorkStage[] }> = {
  "pre-sale": { projectTypes: ["sales", "business_site"], stages: ["qa", "sales"] },
  "method-filter": { projectTypes: ["sales", "business_site"], stages: ["qa", "sales"] },
  "pack-money": { projectTypes: ["sales"], stages: ["sales"] },
  "pack-marketing": { projectTypes: ["sales", "video_reels"], stages: ["marketing"] },
  "pack-seo": { projectTypes: ["business_site", "landing_page"], stages: ["marketing", "qa"] },
  "pack-security": { stages: ["qa", "build"] },
  "pack-video": { projectTypes: ["video_reels"], stages: ["build", "marketing"] },
  "pack-claude-agents": { projectTypes: ["agent_bot", "app"], stages: ["build"] },
  "pack-automation": { projectTypes: ["agent_bot"], stages: ["build"] },
  "formats-38": { projectTypes: ["landing_page", "business_site"], stages: ["design", "build"] },
  "format-app": { projectTypes: ["app"], stages: ["spec", "build"] },
  "format-3d-sites": { projectTypes: ["3d_site"], stages: ["design", "build"] },
  assets: { stages: ["spec"] },
};

function merge<T>(a: T[], b: T[] | undefined): T[] {
  return [...new Set([...(b ?? []), ...a])];
}

function withFallbacks(
  projectTypes: ProjectType[],
  stages: WorkStage[],
): { projectTypes: ProjectType[]; stages: WorkStage[] } {
  return {
    projectTypes: projectTypes.length ? projectTypes : ["business_site"],
    stages: stages.length ? stages : ["build"],
  };
}

type IndexEntry = VaultAsset & {
  /** Server-only body resolver; never serialised to the client. */
  body: () => string;
  /** Pre-tokenised text for search. */
  haystack: string;
};

function fromCourseStep(course: AcademyCourse, step: SiteItem): IndexEntry {
  const kind = packKind(course);
  const text = `${course.id} ${course.title} ${step.id} ${step.title} ${step.summary}`;
  const auto = classify(text);
  const hint = PACK_HINTS[course.id];
  const { projectTypes, stages } = withFallbacks(
    merge(auto.projectTypes, hint?.projectTypes),
    merge(auto.stages, hint?.stages),
  );
  const copyable = isCopyableScript(step.id);
  const prefix = kind === "skill" ? "skl" : "fmt";
  return {
    id: `${prefix}:${course.id}:${step.id}`,
    kind,
    title: step.title,
    summary: step.summary.replace(/^#\s*/, "").slice(0, 240),
    category: course.title,
    categoryId: course.id,
    projectTypes,
    stages,
    access: packAccess(course.id),
    tags: [course.title, ...(step.kind ? [step.kind] : [])],
    href: step.href || undefined,
    copyable,
    related: [],
    source: "sites",
    body: () => (copyable ? getSiteCopyText(step) : ""),
    haystack: tokenize(text).join(" "),
  };
}

function fromTool(catId: string, catTitle: string, tool: ToolItem): IndexEntry {
  const text = `${catId} ${catTitle} ${tool.id} ${tool.title} ${tool.summary}`;
  const auto = classify(text);
  const { projectTypes, stages } = withFallbacks(auto.projectTypes, auto.stages);
  const copyable = hasToolBody(tool.id);
  return {
    id: `skl:tools:${tool.id}`,
    kind: "skill",
    title: tool.title,
    summary: tool.summary.slice(0, 240),
    category: catTitle,
    categoryId: `tools-${catId}`,
    projectTypes,
    stages,
    access: catId.startsWith("aaa-") ? "pro" : "course",
    tags: [catTitle, "Cursor"],
    href: tool.href || undefined,
    copyable,
    related: [],
    source: "tools",
    body: () => (copyable ? getToolCopyText(tool) : ""),
    haystack: tokenize(text).join(" "),
  };
}

function fromTemplate(t: (typeof BUSINESS_TEMPLATES)[number]): IndexEntry {
  const text = `${t.title} ${t.summary} ${t.tags.join(" ")}`;
  return {
    id: `tpl:${t.id}`,
    kind: "template",
    title: t.title,
    summary: t.summary,
    category: "תבניות עסקיות",
    categoryId: "business-templates",
    projectTypes: t.projectTypes,
    stages: t.stages,
    access: t.access,
    tags: t.tags,
    copyable: true,
    related: [],
    source: "template",
    body: () => t.body,
    haystack: tokenize(text).join(" "),
  };
}

function fromLesson(l: LessonRow): IndexEntry {
  const text = `${l.courseId} ${l.courseTitle} ${l.title} ${l.lead} ${l.stageTitles.join(" ")}`;
  const auto = classify(text);
  const courseDefault: ProjectType[] =
    l.courseId === "sites" ? ["landing_page", "business_site"] : ["agent_bot"];
  const { projectTypes, stages } = withFallbacks(
    merge(auto.projectTypes, courseDefault),
    auto.stages,
  );
  return {
    id: `vid:lesson:${l.id}`,
    kind: "video",
    title: l.title,
    summary: l.lead || l.stageTitles.join(" · "),
    category: l.courseTitle,
    categoryId: `academy-${l.courseId}`,
    projectTypes,
    stages,
    access: "course",
    tags: [l.courseTitle, l.moduleId, ...l.stageTitles.slice(0, 3)],
    copyable: false,
    videoUrl: null,
    academyPath: l.academyPath,
    related: [],
    source: "lesson",
    body: () => "",
    haystack: tokenize(text).join(" "),
  };
}

let cache: IndexEntry[] | null = null;

const STOP = new Set([
  "של", "את", "עם", "על", "לא", "כל", "זה", "או", "גם", "אם", "מה", "איך", "רק", "יותר",
  "שלך", "שלכם", "the", "and", "for", "with", "your", "from", "into", "that", "this",
  "claude", "code", "סקיל", "פורמט", "מדריך", "אתר", "בניית", "בונים", "חלק", "שלב",
]);

function meaningful(haystack: string): Set<string> {
  return new Set(haystack.split(" ").filter((w) => w.length > 3 && !STOP.has(w)));
}

/**
 * Link each lesson to its closest formats/skills: must share the project type
 * and real topic words (not just generic ones). Admin links come on top later.
 */
function linkLessons(entries: IndexEntry[]) {
  const assets = entries
    .filter((e) => e.kind !== "video" && e.copyable)
    .map((a) => ({ a, words: meaningful(`${a.title.toLowerCase()} ${a.haystack}`) }));
  const byId = new Map(entries.map((e) => [e.id, e]));
  for (const lesson of entries) {
    if (lesson.kind !== "video") continue;
    const words = meaningful(lesson.haystack);
    const scored = assets
      .map(({ a, words: aw }) => {
        if (!a.projectTypes.some((p) => lesson.projectTypes.includes(p))) return { id: a.id, s: 0 };
        let shared = 0;
        for (const w of aw) if (words.has(w)) shared += 1;
        if (shared < 2) return { id: a.id, s: 0 };
        let s = shared * 3;
        if (a.stages.some((st) => lesson.stages.includes(st))) s += 2;
        if (a.access !== "pro") s += 1;
        return { id: a.id, s };
      })
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s);
    const titles = new Set<string>();
    const picked: string[] = [];
    for (const x of scored) {
      const t = byId.get(x.id)?.title.trim() ?? x.id;
      if (titles.has(t)) continue;
      titles.add(t);
      picked.push(x.id);
      if (picked.length >= 6) break;
    }
    lesson.related = picked;
  }
}

export function getStaticIndex(): IndexEntry[] {
  if (cache) return cache;
  const out: IndexEntry[] = [];
  for (const course of ACADEMY_COURSES) {
    for (const step of course.steps) out.push(fromCourseStep(course, step));
  }
  for (const cat of TOOL_CATEGORIES) {
    for (const tool of cat.tools) out.push(fromTool(cat.id, cat.title, tool));
  }
  for (const t of BUSINESS_TEMPLATES) out.push(fromTemplate(t));
  for (const l of lessons as LessonRow[]) out.push(fromLesson(l));

  // Duplicate ids can appear when a step is shared between packs — keep first.
  const seen = new Set<string>();
  cache = out.filter((e) => (seen.has(e.id) ? false : (seen.add(e.id), true)));
  linkLessons(cache);
  return cache;
}

export type { IndexEntry };

/** Strip server-only fields before sending to the client. */
export function toPublicAsset(e: IndexEntry): VaultAsset {
  return {
    id: e.id,
    kind: e.kind,
    title: e.title,
    summary: e.summary,
    category: e.category,
    categoryId: e.categoryId,
    projectTypes: e.projectTypes,
    stages: e.stages,
    access: e.access,
    tags: e.tags,
    href: e.href,
    copyable: e.copyable,
    videoUrl: e.videoUrl ?? null,
    academyPath: e.academyPath,
    related: e.related,
    source: e.source,
  };
}
