import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getRequestUser, userHasLiveUnlockAsync } from "@/lib/kit-access";
import { toPromptDTO } from "@/lib/prompts";
import {
  createServiceClient,
  hasSupabaseEnv,
  type PromptRow,
} from "@/lib/supabase";
import { createAdminWriteClient, requireAdmin } from "@/lib/supabase-server";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

const patchSchema = z
  .object({
    previewHtml: z.string().min(20).max(2_000_000),
  })
  .strict();

function isTeaserImage(dto: ReturnType<typeof toPromptDTO>): boolean {
  return (
    dto.mediaType === "image" ||
    Boolean(
      dto.mediaUrl &&
        /\.(jpe?g|png|webp|gif|avif)(\?|#|$)/i.test(dto.mediaUrl),
    )
  );
}

function gateMediaUrl(
  dto: ReturnType<typeof toPromptDTO>,
  unlocked: boolean,
) {
  if (!dto.isPremium) return dto;
  if (!unlocked) {
    return {
      ...dto,
      promptText: "",
      // Image teasers stay public; videos wait for unlock + poster on card.
      mediaUrl: isTeaserImage(dto) ? dto.mediaUrl : null,
      previewHtml: null,
    };
  }
  if (dto.mediaUrl && !isTeaserImage(dto)) {
    return { ...dto, mediaUrl: `/api/prompts/${dto.id}/media` };
  }
  return dto;
}

/** Fetch a single prompt. Premium needs admin or coin unlock. */
export async function GET(req: NextRequest, ctx: Ctx) {
  try {
    if (!hasSupabaseEnv()) {
      return NextResponse.json(
        { error: "Supabase not configured" },
        { status: 503 },
      );
    }

    const { id } = await ctx.params;
    const supabase = createServiceClient();
    const { data, error } = await supabase
      .from("prompts")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!data) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const row = data as PromptRow;
    const user = await getRequestUser(req);
    const unlocked = await userHasLiveUnlockAsync(user, row.slug);
    const dto = toPromptDTO(row);

    if (row.is_premium && !unlocked) {
      return NextResponse.json({
        locked: true,
        prompt: gateMediaUrl(dto, false),
      });
    }

    return NextResponse.json({
      prompt: gateMediaUrl(dto, true),
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to load prompt" },
      { status: 500 },
    );
  }
}

/** Attach / replace companion HTML. Admin only. */
export async function PATCH(req: NextRequest, ctx: Ctx) {
  try {
    if (!hasSupabaseEnv()) {
      return NextResponse.json(
        { error: "Supabase not configured" },
        { status: 503 },
      );
    }

    const gate = await requireAdmin(req);
    if ("response" in gate) return gate.response;

    const { id } = await ctx.params;
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 },
      );
    }

    const { sanitizePreviewHtml } = await import("@/lib/sanitize-html");
    const cleanHtml = sanitizePreviewHtml(parsed.data.previewHtml.trim());

    const supabase = await createAdminWriteClient(req);

    const { data, error } = await supabase
      .from("prompts")
      .update({ preview_html: cleanHtml })
      .eq("id", id)
      .select("*")
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!data) {
      return NextResponse.json(
        {
          error:
            "Update blocked or not found. Add SUPABASE_SERVICE_ROLE_KEY on Vercel (Supabase → Settings → API), and ensure your email is in ADMIN_EMAILS.",
        },
        { status: 404 },
      );
    }

    return NextResponse.json({ prompt: toPromptDTO(data as PromptRow) });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to save HTML" },
      { status: 500 },
    );
  }
}
