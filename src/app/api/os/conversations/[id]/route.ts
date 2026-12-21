import { NextResponse } from "next/server";
import { z } from "zod";
import { NO_STORE } from "@/lib/omek/auth";
import { deleteConversation, getConversation, renameConversation } from "@/lib/omek/ai/conversations";
import { getViewer } from "@/lib/omek/tiers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

function err(status: number, code: string, message: string) {
  return NextResponse.json({ error: code, message }, { status, headers: NO_STORE });
}

async function resolve(req: Request, ctx: Ctx) {
  const v = await getViewer(req);
  if (!v.signedIn || !v.user) return { error: err(401, "signin", "צריך להתחבר") } as const;
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) return { error: err(400, "bad_id", "מזהה לא תקין") } as const;
  return { userId: v.user.id, id } as const;
}

export async function GET(req: Request, ctx: Ctx) {
  const r = await resolve(req, ctx);
  if ("error" in r) return r.error;
  const conv = await getConversation(r.userId, r.id);
  if (!conv) return err(404, "not_found", "השיחה לא נמצאה");
  return NextResponse.json({ conversation: conv }, { headers: NO_STORE });
}

export async function PATCH(req: Request, ctx: Ctx) {
  const r = await resolve(req, ctx);
  if ("error" in r) return r.error;
  const parsed = z.object({ title: z.string().trim().min(1).max(120) }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) return err(400, "bad_input", "שם לא תקין");
  const ok = await renameConversation(r.userId, r.id, parsed.data.title);
  return ok ? NextResponse.json({ ok: true }, { headers: NO_STORE }) : err(503, "storage", "השינוי לא נשמר");
}

export async function DELETE(req: Request, ctx: Ctx) {
  const r = await resolve(req, ctx);
  if ("error" in r) return r.error;
  const ok = await deleteConversation(r.userId, r.id);
  return ok ? NextResponse.json({ ok: true }, { headers: NO_STORE }) : err(503, "storage", "המחיקה נכשלה");
}
