import { NextRequest, NextResponse } from "next/server";
import { auditLog } from "@/lib/audit-log";
import {
  getRequestUser,
  userHasLiveUnlockAsync,
} from "@/lib/kit-access";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { resolveAccessMediaUrl } from "@/lib/storage";
import {
  createServiceClient,
  hasSupabaseEnv,
  type PromptRow,
} from "@/lib/supabase";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Redirect to a short-lived signed Storage URL after unlock.
 * Falls back to the stored media_url if signing fails — students keep learning.
 */
export async function GET(req: NextRequest, ctx: Ctx) {
  const ip = clientIp(req);

  try {
    if (!hasSupabaseEnv()) {
      return NextResponse.json({ error: "Not configured" }, { status: 503 });
    }

    const user = await getRequestUser(req);
    const rlKey = user?.id ? `media:u:${user.id}` : `media:ip:${ip}`;
    const limited = rateLimit(rlKey, 120, 60_000);
    if (!limited.ok) {
      auditLog("rate_limited", { route: "prompts.media", ip });
      return NextResponse.json({ error: "Too many requests." }, { status: 429 });
    }

    if (!user) {
      auditLog("media.denied", { reason: "auth", ip });
      return NextResponse.json({ error: "Sign in required." }, { status: 401 });
    }

    const { id } = await ctx.params;
    const supabase = createServiceClient();
    const { data, error } = await supabase
      .from("prompts")
      .select("id, slug, media_url, media_type, is_premium")
      .eq("id", id)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!data) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const row = data as Pick<
      PromptRow,
      "id" | "slug" | "media_url" | "media_type" | "is_premium"
    >;
    if (!row.media_url) {
      return NextResponse.json({ error: "No media" }, { status: 404 });
    }

    const isImageTeaser =
      row.media_type === "image" ||
      /\.(jpe?g|png|webp|gif|avif)(\?|#|$)/i.test(row.media_url);

    if (row.is_premium && !(await userHasLiveUnlockAsync(user, row.slug))) {
      // Signed-in students may see still teasers — not video / full kit.
      if (!isImageTeaser) {
        auditLog("media.denied", {
          reason: "locked",
          slug: row.slug,
          email: user.email,
        });
        return NextResponse.json(
          { error: "Unlock this site with academy coins first." },
          { status: 402 },
        );
      }
    }

    const access = await resolveAccessMediaUrl(supabase, row.media_url, 120);
    auditLog("media.ok", {
      slug: row.slug,
      signed: access.signed,
      email: user.email,
    });

    const res = NextResponse.redirect(access.url, 302);
    res.headers.set("Cache-Control", "private, no-store");
    res.headers.set("X-Content-Type-Options", "nosniff");
    return res;
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Media failed" },
      { status: 500 },
    );
  }
}
