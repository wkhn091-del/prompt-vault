import { NextResponse } from "next/server";
import { z } from "zod";
import { NO_STORE } from "@/lib/omek/auth";
import { BUILDER_MONTHLY, type LibrarySkill, type OwnedSkill } from "@/lib/omek/factory/catalog";
import { checkSafety } from "@/lib/omek/factory/safety";
import { countMonthlySaves, factoryReady, importSkill, listOwnedSkills, listPublishedSkills, logSkillEvent } from "@/lib/omek/factory/store";
import { createServiceClient } from "@/lib/supabase";
import { tierAllows } from "@/lib/omek/taxonomy";
import { getViewer } from "@/lib/omek/tiers";
import { rateLimitAsync as rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function err(status: number, code: string, message: string) {
  return NextResponse.json({ error: code, message }, { status, headers: NO_STORE });
}

/** Library (metadata only, with lock state), the viewer's own skills and their monthly quota. */
export async function GET(req: Request) {
  const viewer = await getViewer(req);
  const tier = viewer.tier;
  const library: LibrarySkill[] = (await listPublishedSkills()).map((s) => ({
    slug: s.slug,
    title: s.title,
    summary: s.summary,
    kind: s.kind,
    domain: s.domain,
    styles: s.styles,
    version: s.current_version,
    quality: s.quality_score,
    plan: s.access,
    locked: !tierAllows(tier, s.access),
  }));
  let mine: OwnedSkill[] = [];
  let used = 0;
  if (viewer.user && factoryReady()) {
    try {
      const db = createServiceClient();
      const [owned, count] = await Promise.all([listOwnedSkills(db, viewer.user.id), countMonthlySaves(db, viewer.user.id)]);
      used = count;
      mine = owned.map((s) => ({ slug: s.slug, title: s.title, summary: s.summary, kind: s.kind, version: s.current_version, quality: s.quality_score, createdAt: s.created_at }));
    } catch {
      /* tables not migrated yet */
    }
  }
  const limit = BUILDER_MONTHLY[tier];
  return NextResponse.json(
    { signedIn: viewer.signedIn, tier, ready: factoryReady(), quota: { used, limit, remaining: Math.max(0, limit - used) }, library, mine },
    { headers: NO_STORE },
  );
}

const saveSchema = z.object({
  title: z.string().trim().min(2).max(140),
  name: z.string().trim().max(80).optional(),
  skillMd: z.string().min(300).max(200_000),
  launchPrompt: z.string().max(12_000).optional(),
});

/** Save a skill the builder wrote: safety, quota, then a private skill owned by the user. */
export async function POST(req: Request) {
  const viewer = await getViewer(req);
  if (!viewer.signedIn || !viewer.user) return err(401, "signin", "צריך להתחבר כדי לשמור סקיל");
  if (!factoryReady()) return err(503, "not_ready", "המפעל עוד לא מוגדר בשרת הזה.");
  const userId = viewer.user.id;
  const burst = await rateLimit(`os-skill-save:${userId}`, 6, 60_000);
  if (!burst.ok) return err(429, "slow_down", "רגע, יותר מדי שמירות בדקה.");

  const parsed = saveSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return err(400, "bad_input", "הסקיל קצר או ארוך מדי לשמירה");
  const { title, name, skillMd, launchPrompt } = parsed.data;

  const db = createServiceClient();
  const verdict = checkSafety(`${skillMd}\n${launchPrompt ?? ""}`);
  if (!verdict.ok) {
    await logSkillEvent(db, { userId, action: "blocked", meta: { where: "save", category: verdict.category } });
    return err(422, "not_here", `את זה לא שומרים כאן (${verdict.label}).`);
  }

  const limit = BUILDER_MONTHLY[viewer.tier];
  let used: number;
  try {
    used = await countMonthlySaves(db, userId);
  } catch {
    return err(503, "not_ready", "צריך להריץ את המיגרציה של מפעל הסקילים.");
  }
  if (used >= limit) {
    return err(402, "month_over", `שמרת כבר ${used} סקילים החודש, כל מה שהמסלול שלך כולל. המכסה מתחדשת בתחילת החודש, ומסלול גבוה יותר פותח עוד.`);
  }

  const main = name && !/^---\s*\n/.test(skillMd) ? `---\nname: ${name}\ndescription: ${title}\n---\n\n${skillMd}` : skillMd;
  try {
    const res = await importSkill(
      db,
      { fileName: `${name || title}/SKILL.md`, main, extras: launchPrompt?.trim() ? [{ path: "LAUNCH.md", content: launchPrompt.trim() }] : [] },
      { userId, ownerId: userId, sourceKind: "user", sourceRef: "builder", stripContacts: false, autoPublish: true, changelog: "נבנה בבונה הסקילים" },
    );
    if (!res.ok) return err(422, "not_here", res.error || "השמירה נכשלה");
    return NextResponse.json(
      { slug: res.slug, title: res.title, score: res.score, quota: { used: used + 1, limit, remaining: Math.max(0, limit - used - 1) } },
      { headers: NO_STORE },
    );
  } catch {
    return err(500, "save_failed", "השמירה נכשלה. נסו שוב בעוד רגע.");
  }
}
