import { NextResponse } from "next/server";
import { z } from "zod";
import { NO_STORE } from "@/lib/omek/auth";
import { SKILL_TOOLS } from "@/lib/omek/factory/catalog";
import { buildSkillPackage, licenseeMark } from "@/lib/omek/factory/deliver";
import { factoryReady, loadSkillForDelivery, logSkillEvent } from "@/lib/omek/factory/store";
import { createServiceClient } from "@/lib/supabase";
import { tierAllows } from "@/lib/omek/taxonomy";
import { getViewer } from "@/lib/omek/tiers";
import { rateLimitAsync as rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DAILY: Record<string, number> = { free: 5, course: 40, pro: 120, admin: 10_000 };

function err(status: number, code: string, message: string) {
  return NextResponse.json({ error: code, message }, { status, headers: NO_STORE });
}

/** GET ?slug=&tool= → the files laid out for Claude Code or Cursor, the launch prompt and install steps. */
export async function GET(req: Request) {
  if (!factoryReady()) return err(503, "not_ready", "המפעל עוד לא מוגדר בשרת הזה.");
  const u = new URL(req.url);
  const slug = z.string().regex(/^[a-z0-9][a-z0-9-]{1,79}$/).safeParse(u.searchParams.get("slug") || "");
  const tool = z.enum(SKILL_TOOLS).catch("claude_code").parse(u.searchParams.get("tool") || "claude_code");
  if (!slug.success) return err(400, "bad_input", "שם סקיל לא תקין");

  const viewer = await getViewer(req);
  const userId = viewer.user?.id ?? null;
  if (userId) {
    const burst = await rateLimit(`os-skill-pkg:${userId}`, 30, 60_000);
    if (!burst.ok) return err(429, "slow_down", "רגע, יותר מדי בקשות בדקה.");
  }
  const db = createServiceClient();
  const found = await loadSkillForDelivery(db, slug.data, { allowUnpublished: viewer.tier === "admin", userId });
  if (!found) return err(404, "not_found", "הסקיל לא נמצא");

  const own = Boolean(found.skill.owner_id);
  const open = Boolean(userId) && (own || tierAllows(viewer.tier, found.skill.access));
  if (open && !own && viewer.tier !== "admin") {
    const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const { count } = await db
      .from("omek_skill_events")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId!)
      .in("action", ["get_skill", "download"])
      .gte("created_at", since);
    if ((count ?? 0) >= (DAILY[viewer.tier] ?? 5)) return err(429, "day_over", "הגעת למכסת הסקילים היומית של המסלול. היא מתחדשת תוך 24 שעות.");
  }

  const pkg = buildSkillPackage({
    slug: found.skill.slug,
    title: found.skill.title,
    summary: found.skill.summary,
    version: found.version,
    skillMd: found.skillMd,
    files: found.files,
    tool,
    userId,
    preview: !open,
  });
  if (userId && open && !own) {
    await logSkillEvent(db, { skillId: found.skill.id, userId, action: "download", meta: { tool, version: found.version, mark: licenseeMark(userId) } });
  }
  return NextResponse.json(
    { ...pkg, title: found.skill.title, plan: found.skill.access, own, signedIn: Boolean(userId) },
    { headers: NO_STORE },
  );
}
