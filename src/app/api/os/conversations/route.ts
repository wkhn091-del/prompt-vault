import { NextResponse } from "next/server";
import { z } from "zod";
import { NO_STORE } from "@/lib/omek/auth";
import { CHAT_VARIANTS, listConversations, saveConversation } from "@/lib/omek/ai/conversations";
import { getViewer } from "@/lib/omek/tiers";
import { rateLimitAsync as rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const messageSchema = z.object({
  role: z.enum(["user", "model"]),
  text: z.string().max(120000),
});

const saveSchema = z.object({
  id: z.string().uuid().nullish(),
  variant: z.enum(CHAT_VARIANTS),
  title: z.string().trim().max(120).nullish(),
  projectType: z.string().max(40).nullish(),
  messages: z.array(messageSchema).max(600),
});

function err(status: number, code: string, message: string) {
  return NextResponse.json({ error: code, message }, { status, headers: NO_STORE });
}

/** The signed-in user's saved conversations (newest first). */
export async function GET(req: Request) {
  const v = await getViewer(req);
  if (!v.signedIn || !v.user) return err(401, "signin", "צריך להתחבר");
  const variant = z.enum(CHAT_VARIANTS).safeParse(new URL(req.url).searchParams.get("variant"));
  if (!variant.success) return err(400, "bad_input", "variant חסר");
  const res = await listConversations(v.user.id, variant.data);
  if (!res.ok) return err(503, "storage", "שמירת השיחות לא זמינה כרגע");
  return NextResponse.json({ items: res.items }, { headers: NO_STORE });
}

/** Creates or updates a conversation (full message list). */
export async function POST(req: Request) {
  const v = await getViewer(req);
  if (!v.signedIn || !v.user) return err(401, "signin", "צריך להתחבר");
  const limited = await rateLimit(`os-conv:${v.user.id}`, 60, 60_000);
  if (!limited.ok) return err(429, "slow_down", "יותר מדי שמירות בדקה");

  const parsed = saveSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return err(400, "bad_input", "שיחה לא תקינה");
  const messages = parsed.data.messages.filter((m) => m.text.trim());
  if (!messages.length) return err(400, "bad_input", "שיחה ריקה");

  const saved = await saveConversation(v.user.id, {
    id: parsed.data.id ?? null,
    variant: parsed.data.variant,
    title: parsed.data.title ?? null,
    projectType: parsed.data.projectType ?? null,
    messages,
  });
  if (!saved) return err(503, "storage", "שמירת השיחות לא זמינה כרגע");
  return NextResponse.json({ conversation: saved }, { headers: NO_STORE });
}
