import { NextResponse } from "next/server";
import { z } from "zod";
import { NO_STORE } from "@/lib/omek/auth";
import { listModels } from "@/lib/omek/ai/gemini";
import { deleteUserKey, keyStorageReady, saveUserKey } from "@/lib/omek/ai/keys";
import { getViewer } from "@/lib/omek/tiers";
import { clientIp, rateLimitAsync as rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Keys from Google AI Studio: classic "AIza…" keys and the newer auth keys. */
const KEY_SHAPE = /^[A-Za-z0-9._-]{30,200}$/;
const bodySchema = z.object({ key: z.string().max(200) });

function err(status: number, code: string, message: string, hint?: string) {
  return NextResponse.json({ error: code, message, hint }, { status, headers: NO_STORE });
}

/**
 * Validates a Gemini key with Google, then stores it encrypted.
 * The key is never echoed back, logged, or sent anywhere but Google.
 */
export async function POST(req: Request) {
  const viewer = await getViewer(req);
  if (!viewer.signedIn || !viewer.user) return err(401, "signin", "צריך להתחבר קודם");
  const userId = viewer.user.id;

  const a = await rateLimit(`os-ai-key:${userId}`, 6, 10 * 60_000);
  const b = await rateLimit(`os-ai-key-ip:${clientIp(req)}`, 12, 10 * 60_000);
  if (!a.ok || !b.ok) return err(429, "slow_down", "יותר מדי ניסיונות. נסו שוב בעוד כמה דקות.");

  if (!keyStorageReady()) return err(503, "not_ready", "חיבור מפתחות עוד לא הופעל באתר. נסו שוב מאוחר יותר.");

  let raw: string;
  try {
    const parsed = bodySchema.safeParse(await req.json());
    if (!parsed.success) return err(400, "bad_input", "המפתח לא נקלט");
    raw = parsed.data.key;
  } catch {
    return err(400, "bad_input", "המפתח לא נקלט");
  }
  const key = raw.replace(/\s+/g, "").replace(/^["']|["']$/g, "");

  if (!KEY_SHAPE.test(key)) {
    return err(
      400,
      "bad_shape",
      "זה לא נראה כמו מפתח Gemini.",
      "מפתח של Google AI Studio הוא רצף ארוך של אותיות ומספרים באנגלית. ודאו שהעתקתם את כל המפתח בלחיצה על כפתור ההעתקה ב־AI Studio, בלי רווחים ובלי מרכאות.",
    );
  }

  const check = await listModels(key);
  if (!check.ok) {
    return check.reason === "bad_key"
      ? err(
          400,
          "bad_key",
          "Google לא אישר את המפתח.",
          "בדקו שהמפתח נוצר ב־Google AI Studio ושהעתקתם אותו במלואו. מפתח ישן שאינו מוגבל ל־Gemini נחסם אצל Google: צרו מפתח חדש ב־AI Studio, או סמנו בו Restrict to Gemini API only. מפתח חדש עובד בדרך כלל תוך דקה.",
        )
      : err(503, "unavailable", "לא הצלחנו להגיע ל־Google כרגע.", "נסו שוב בעוד דקה.");
  }
  if (!check.models.length) {
    return err(
      400,
      "no_models",
      "המפתח תקין, אבל אין לו גישה למודלי Gemini.",
      "ודאו שה־Generative Language API פעיל בפרויקט של המפתח ב־Google AI Studio.",
    );
  }

  const ok = await saveUserKey(userId, key, check.models);
  if (!ok) return err(500, "save_failed", "המפתח תקין, אבל השמירה נכשלה. נסו שוב.");
  return NextResponse.json({ ok: true, last4: key.slice(-4), models: check.models.length }, { headers: NO_STORE });
}

export async function DELETE(req: Request) {
  const viewer = await getViewer(req);
  if (!viewer.signedIn || !viewer.user) return err(401, "signin", "צריך להתחבר קודם");
  const a = await rateLimit(`os-ai-key-del:${viewer.user.id}`, 10, 10 * 60_000);
  if (!a.ok) return err(429, "slow_down", "יותר מדי ניסיונות. נסו שוב בעוד כמה דקות.");
  const ok = await deleteUserKey(viewer.user.id);
  if (!ok) return err(500, "delete_failed", "המחיקה נכשלה. נסו שוב.");
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
