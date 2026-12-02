import { NextRequest, NextResponse } from "next/server";
import {
  createServiceClient,
  hasSupabaseEnv,
  type PromptRow,
} from "@/lib/supabase";
import { getRequestUser, userHasLiveUnlock } from "@/lib/kit-access";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Stream / redirect premium prompt media only after admin or coin unlock.
 * Locked students never receive the raw public Storage URL from the app.
 */
export async function GET(req: NextRequest, ctx: Ctx) {
  try {
    if (!hasSupabaseEnv()) {
      return NextResponse.json({ error: "Not configured" }, { status: 503 });
    }

    const user = await getRequestUser(req);
    if (!user) {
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

    if (row.is_premium && !userHasLiveUnlock(user, row.slug)) {
      return NextResponse.json(
        { error: "Unlock this site with academy coins first." },
        { status: 402 },
      );
    }

    // 302 to storage — URL only revealed after unlock (admin free).
    return NextResponse.redirect(row.media_url, 302);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Media failed" },
      { status: 500 },
    );
  }
}
