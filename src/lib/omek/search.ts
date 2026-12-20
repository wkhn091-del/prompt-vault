import "server-only";
import { tokenize } from "./taxonomy";
import type { IndexEntry } from "./static-index";
import type { AssetKind, ProjectType, WorkStage } from "./types";

export type SearchQuery = {
  q?: string;
  projectType?: ProjectType | null;
  stage?: WorkStage | null;
  kind?: AssetKind | null;
  categoryId?: string | null;
};

/** Hebrew/English synonyms so "קליניקה" finds "clinic" formats and vice versa. */
const SYNONYMS: Record<string, string[]> = {
  קליניקה: ["clinic", "medical", "רפואה", "טיפול", "קוסמטיקה", "aesthetic"],
  clinic: ["קליניקה", "medical", "רפואה"],
  נחיתה: ["landing", "lp"],
  landing: ["נחיתה"],
  משחק: ["game", "unity", "playcanvas", "three"],
  game: ["משחק"],
  רילס: ["reels", "video", "וידאו", "סרטון", "instagram"],
  reels: ["רילס", "וידאו"],
  וידאו: ["video", "סרטון", "רילס"],
  סוכן: ["agent", "bot", "בוט", "mcp"],
  agent: ["סוכן", "בוט"],
  תלת: ["3d", "three", "webgl", "r3f"],
  "3d": ["תלת", "three", "webgl"],
  אנימציה: ["motion", "animation", "gsap", "scroll"],
  עיצוב: ["design", "ui", "frontend"],
  מכירה: ["sales", "מכירות", "הצעת", "לקוח"],
  שיווק: ["marketing", "seo", "content"],
  אפליקציה: ["app", "mobile", "expo"],
  חנות: ["ecom", "shop", "איקומרס"],
  מסעדה: ["restaurant", "food", "תפריט"],
  נדלן: ["real estate", "נכסים"],
};

export function expandTerms(q: string): string[] {
  const base = tokenize(q);
  const out = new Set(base);
  for (const t of base) {
    for (const [k, vals] of Object.entries(SYNONYMS)) {
      if (t === k || t.includes(k)) vals.forEach((v) => tokenize(v).forEach((x) => out.add(x)));
    }
  }
  return [...out];
}

export function scoreEntry(e: IndexEntry, terms: string[]): number {
  if (!terms.length) return 0;
  const title = e.title.toLowerCase();
  let s = 0;
  for (const t of terms) {
    if (title.includes(t)) s += 5;
    if (e.haystack.includes(t)) s += 2;
    if (e.tags.some((tag) => tag.toLowerCase().includes(t))) s += 1;
  }
  return s;
}

export function searchIndex(all: IndexEntry[], query: SearchQuery): IndexEntry[] {
  const terms = query.q ? expandTerms(query.q) : [];
  const filtered = all.filter(
    (e) =>
      (!query.projectType || e.projectTypes.includes(query.projectType)) &&
      (!query.stage || e.stages.includes(query.stage)) &&
      (!query.kind || e.kind === query.kind) &&
      (!query.categoryId || e.categoryId === query.categoryId),
  );
  if (!terms.length) return filtered;
  return filtered
    .map((e) => ({ e, s: scoreEntry(e, terms) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .map((x) => x.e);
}
