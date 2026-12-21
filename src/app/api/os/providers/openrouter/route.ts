import { NextResponse } from "next/server";
import { z } from "zod";
import { NO_STORE } from "@/lib/omek/auth";
import { deleteProviderKey, keyStorageReady, saveProviderKey } from "@/lib/omek/ai/keys";
import { verifyOpenRouterKey } from "@/lib/omek/ai/openrouter";
import { getViewer } from "@/lib/omek/tiers";
import { clientIp, rateLimitAsync as rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const KEY_SHAPE = /^sk-or-[A-Za-z0-9_-]{20,200}$/;
const bodySchema = z.object({ key: z.string().max(240) });

function err(status: number, code: string, message: string) {
  return NextResponse.json({ error: code, message }, { status, headers: NO_STORE });
}

/** Validates an OpenRouter key, then stores it encrypted. Never echoed or logged. */
export async function POST(req: Request) {
  const viewer = await getViewer(req);
  if (!viewer.signedIn || !viewer.user) return err(401, "signin", "צריך להתחבר קודם");
  const userId = viewer.user.id;

  const a = await rateLimit(`os-or-key:${userId}`, 6, 10 * 60_000);
  const b = await rateLimit(`os-or-key-ip:${clientIp(req)}`, 12, 10 * 60_000);
  if (!a.ok || !b.ok) return err(429, "slow_down", "יותר מדי ניסיונות. נסו שוב בעוד כמה דקות.");
  if (!keyStorageReady()) return err(503, "not_ready", "חיבור מפתחות עוד לא הופעל באתר.");

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return err(400, "bad_input", "המפתח לא נקלט");
  const key = parsed.data.key.replace(/\s+/g, "").replace(/^["']|["']$/g, "");
  if (!KEY_SHAPE.test(key)) return err(400, "bad_shape", "זה לא נראה כמו מפתח OpenRouter. מפתח תקין מתחיל ב־sk-or-");

  const check = await verifyOpenRouterKey(key);
  if (check === "bad_key") return err(400, "bad_key", "OpenRouter לא אישר את המפתח. ודאו שהעתקתם אותו במלואו.");
  if (check === "unavailable") return err(503, "unavailable", "לא הצלחנו להגיע ל־OpenRouter כרגע. נסו שוב בעוד דקה.");

  const ok = await saveProviderKey(userId, "openrouter", key);
  if (!ok) return err(500, "save_failed", "המפתח תקין, אבל השמירה נכשלה. נסו שוב.");
  return NextResponse.json({ ok: true, last4: key.slice(-4) }, { headers: NO_STORE });
}

export async function DELETE(req: Request) {
  const viewer = await getViewer(req);
  if (!viewer.signedIn || !viewer.user) return err(401, "signin", "צריך להתחבר קודם");
  const a = await rateLimit(`os-or-key-del:${viewer.user.id}`, 10, 10 * 60_000);
  if (!a.ok) return err(429, "slow_down", "יותר מדי ניסיונות. נסו שוב בעוד כמה דקות.");
  const ok = await deleteProviderKey(viewer.user.id, "openrouter");
  if (!ok) return err(500, "delete_failed", "המחיקה נכשלה. נסו שוב.");
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
