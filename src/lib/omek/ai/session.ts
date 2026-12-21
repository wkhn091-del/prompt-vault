import "server-only";
import type { AccessTier } from "../types";
import { getUserKey } from "./keys";
import { chainFor, chainKindForTier, intersectAvailable, tasteLimit, type ChainKind } from "./models";
import { takeTaste } from "./quota";

export type AiSession =
  | { ok: true; key: string; chain: string[]; kind: ChainKind; source: "own" | "taste"; remaining: number }
  | { ok: false; status: number; code: string; message: string };

/** Own encrypted Gemini key first; otherwise the daily taste on the site key. */
export async function openAiSession(userId: string, tier: AccessTier): Promise<AiSession> {
  const own = await getUserKey(userId);
  if (own) {
    return { ok: true, key: own.key, chain: intersectAvailable(chainFor(chainKindForTier(tier)), own.models), kind: chainKindForTier(tier), source: "own", remaining: -1 };
  }
  const sk = process.env.GEMINI_API_KEY?.trim();
  if (!sk) return { ok: false, status: 402, code: "need_key", message: "כדי להתחיל, חברו מפתח Gemini אישי (חינם, דקה אחת)." };
  const limit = tasteLimit(tier);
  const take = await takeTaste(userId, limit);
  if (!take.allowed) {
    return { ok: false, status: 402, code: "taste_over", message: "נגמרו שאלות הטעימה להיום. חברו מפתח Gemini אישי וחינמי כדי להמשיך בלי הגבלה של האתר." };
  }
  return { ok: true, key: sk, chain: chainFor("taste"), kind: "taste", source: "taste", remaining: Math.max(0, limit - take.used) };
}
