import { NextResponse } from "next/server";
import { z } from "zod";
import { NO_STORE } from "@/lib/omek/auth";
import { KEY_SHAPES, verifyProviderKey } from "@/lib/omek/ai/architect-providers";
import { deleteProviderKey, keyStorageReady, saveProviderKey } from "@/lib/omek/ai/keys";
import { PROVIDERS } from "@/lib/omek/ai/model-options";
import { getViewer } from "@/lib/omek/tiers";
import { clientIp, rateLimitAsync as rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** OpenRouter has its own static route; Gemini lives under /api/os/assistant/key. */
const DIRECT = ["anthropic", "openai", "xai"] as const;
type Direct = (typeof DIRECT)[number];

const bodySchema = z.object({ key: z.string().max(400) });

function err(status: number, code: string, message: string) {
  return NextResponse.json({ error: code, message }, { status, headers: NO_STORE });
}

async function providerOf(ctx: { params: Promise<{ provider: string }> }): Promise<Direct | null> {
  const { provider } = await ctx.params;
  return (DIRECT as readonly string[]).includes(provider) ? (provider as Direct) : null;
}

/** Validates a provider key with the provider itself, then stores it encrypted. Never echoed or logged. */
export async function POST(req: Request, ctx: { params: Promise<{ provider: string }> }) {
  const provider = await providerOf(ctx);
  if (!provider) return err(404, "unknown_provider", "ספק לא מוכר");
  const name = PROVIDERS.find((p) => p.id === provider)!.name;

  const viewer = await getViewer(req);
  if (!viewer.signedIn || !viewer.user) return err(401, "signin", "צריך להתחבר קודם");
  const userId = viewer.user.id;

  const a = await rateLimit(`os-pk:${provider}:${userId}`, 6, 10 * 60_000);
  const b = await rateLimit(`os-pk-ip:${clientIp(req)}`, 20, 10 * 60_000);
  if (!a.ok || !b.ok) return err(429, "slow_down", "יותר מדי ניסיונות. נסו שוב בעוד כמה דקות.");
  if (!keyStorageReady()) return err(503, "not_ready", "חיבור מפתחות עוד לא הופעל באתר.");

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return err(400, "bad_input", "המפתח לא נקלט");
  const key = parsed.data.key.replace(/\s+/g, "").replace(/^["']|["']$/g, "");
  const shape = KEY_SHAPES[provider];
  if (!shape.re.test(key)) return err(400, "bad_shape", `זה לא נראה כמו מפתח ${name}. ${shape.hint}`);

  const check = await verifyProviderKey(provider, key);
  if (check === "bad_key") return err(400, "bad_key", `${name} לא אישר את המפתח. ודאו שהעתקתם אותו במלואו ושהוא פעיל.`);
  if (check === "unavailable") return err(503, "unavailable", `לא הצלחנו להגיע ל-${name} כרגע. נסו שוב בעוד דקה.`);

  const ok = await saveProviderKey(userId, provider, key);
  if (!ok) return err(500, "save_failed", "המפתח תקין, אבל השמירה נכשלה. נסו שוב.");
  return NextResponse.json({ ok: true, last4: key.slice(-4) }, { headers: NO_STORE });
}

export async function DELETE(req: Request, ctx: { params: Promise<{ provider: string }> }) {
  const provider = await providerOf(ctx);
  if (!provider) return err(404, "unknown_provider", "ספק לא מוכר");
  const viewer = await getViewer(req);
  if (!viewer.signedIn || !viewer.user) return err(401, "signin", "צריך להתחבר קודם");
  const a = await rateLimit(`os-pk-del:${viewer.user.id}`, 10, 10 * 60_000);
  if (!a.ok) return err(429, "slow_down", "יותר מדי ניסיונות. נסו שוב בעוד כמה דקות.");
  const ok = await deleteProviderKey(viewer.user.id, provider);
  if (!ok) return err(500, "delete_failed", "המחיקה נכשלה. נסו שוב.");
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
