import { NextResponse } from "next/server";
import { brandPromptBlock } from "@/lib/omek/brand/kit";
import { getBrandKit } from "@/lib/omek/brand/store";
import { factoryReady } from "@/lib/omek/factory/store";
import { createServiceClient } from "@/lib/supabase";
import { z } from "zod";
import { NO_STORE } from "@/lib/omek/auth";
import { buildSystemPrompt } from "@/lib/omek/ai/assistant";
import { fitHistory } from "@/lib/omek/ai/conversations";
import { streamWithFallback, type GeminiContent } from "@/lib/omek/ai/gemini";
import { getKeyStatus, getUserKey, keyStorageReady } from "@/lib/omek/ai/keys";
import {
  chainFor,
  chainKindForTier,
  historyBudget,
  intersectAvailable,
  maxTokensFor,
  modelLabel,
  tasteLimit,
} from "@/lib/omek/ai/models";
import { OR_PREFIX } from "@/lib/omek/ai/model-options";
import { openRouterChat } from "@/lib/omek/ai/openrouter-chat";
import { refundTaste, takeTaste, tasteUsed } from "@/lib/omek/ai/quota";
import { getViewer } from "@/lib/omek/tiers";
import { PROJECT_TYPES } from "@/lib/omek/types";
import { clientIp, rateLimitAsync as rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

function serverKey(): string | null {
  const k = process.env.GEMINI_API_KEY?.trim();
  return k ? k : null;
}

/** Status for the assistant panel. Never includes any key. */
export async function GET(req: Request) {
  const viewer = await getViewer(req);
  if (!viewer.signedIn || !viewer.user) {
    return NextResponse.json({ signedIn: false }, { headers: NO_STORE });
  }
  const own = await getKeyStatus(viewer.user.id);
  const limit = tasteLimit(viewer.tier);
  const used = await tasteUsed(viewer.user.id);
  const kind = chainKindForTier(viewer.tier);
  return NextResponse.json(
    {
      signedIn: true,
      tier: viewer.tier,
      keyStorage: keyStorageReady(),
      ownKey: { connected: own.hasKey, addedAt: own.addedAt, last4: own.last4 },
      taste: { available: Boolean(serverKey()), limit, used, remaining: Math.max(0, limit - used) },
      level: own.hasKey ? modelLabel(intersectAvailable(chainFor(kind), own.models)[0] ?? "") : modelLabel(chainFor("taste")[0] ?? ""),
    },
    { headers: NO_STORE },
  );
}

const chatSchema = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "model"]), text: z.string().trim().min(1).max(120000) }))
    .min(1)
    .max(600),
  projectType: z.enum(PROJECT_TYPES).nullish(),
  tool: z.string().max(40).nullish(),
  brandId: z.string().uuid().nullish(),
  model: z.string().max(120).nullish(),
});

function err(status: number, code: string, message: string) {
  return NextResponse.json({ error: code, message }, { status, headers: NO_STORE });
}

/** Streams the assistant's reply as plain text. Model metadata rides in headers. */
export async function POST(req: Request) {
  const viewer = await getViewer(req);
  if (!viewer.signedIn || !viewer.user) return err(401, "signin", "צריך להתחבר כדי לדבר עם האדריכל");
  const userId = viewer.user.id;

  const burst = await rateLimit(`os-ai:${userId}`, 12, 60_000);
  const ipBurst = await rateLimit(`os-ai-ip:${clientIp(req)}`, 30, 60_000);
  if (!burst.ok || !ipBurst.ok) return err(429, "slow_down", "רגע, יותר מדי הודעות בדקה. נסו שוב בעוד רגע.");

  let parsed;
  try {
    parsed = chatSchema.safeParse(await req.json());
  } catch {
    return err(400, "bad_json", "בקשה לא תקינה");
  }
  if (!parsed.success) return err(400, "bad_input", "ההודעה ארוכה מדי או ריקה");
  const { messages, projectType, tool, brandId, model } = parsed.data;
  const last = messages[messages.length - 1];
  if (last.role !== "user" || last.text.length > 12000) {
    return err(400, "bad_input", "ההודעה האחרונה צריכה להיות שלך, עד 12,000 תווים");
  }

  // The user's chosen brand kit (their own only) overrides default palettes, fonts and tone.
  const brand = brandId && factoryReady() ? await getBrandKit(createServiceClient(), userId, brandId).catch(() => null) : null;
  const withBrand = (system: string) => (brand ? `${system}\n\n${brandPromptBlock(brand)}` : system);

  if (model?.startsWith(OR_PREFIX)) {
    return openRouterChat({
      userId,
      tier: viewer.tier,
      modelId: model.slice(OR_PREFIX.length),
      messages,
      buildSystem: async (trimmed) => {
        const recentUserText = trimmed
          .filter((m) => m.role === "user")
          .slice(-3)
          .map((m) => m.text)
          .join("\n");
        return withBrand((await buildSystemPrompt({ tier: viewer.tier, recentUserText, projectType, tool })).system);
      },
      maxOutputTokens: maxTokensFor(chainKindForTier(viewer.tier)),
      signal: req.signal,
    });
  }

  const own = await getUserKey(userId);
  let key: string;
  let chain: string[];
  let source: "own" | "taste";
  let remaining = -1;
  let kind = chainKindForTier(viewer.tier) as ReturnType<typeof chainKindForTier> | "taste";

  if (own) {
    key = own.key;
    chain = intersectAvailable(chainFor(chainKindForTier(viewer.tier)), own.models);
    source = "own";
  } else {
    const sk = serverKey();
    if (!sk) return err(402, "need_key", "כדי להתחיל, חברו מפתח Gemini אישי (חינם, דקה אחת).");
    const limit = tasteLimit(viewer.tier);
    const take = await takeTaste(userId, limit);
    if (!take.allowed) return err(402, "taste_over", "נגמרו שאלות הטעימה להיום. חברו מפתח Gemini אישי וחינמי כדי להמשיך בלי הגבלה של האתר.");
    key = sk;
    chain = chainFor("taste");
    kind = "taste";
    source = "taste";
    remaining = Math.max(0, limit - take.used);
  }

  const { messages: trimmed } = fitHistory(messages, historyBudget(kind));

  const recentUserText = trimmed
    .filter((m) => m.role === "user")
    .slice(-3)
    .map((m) => m.text)
    .join("\n");
  const allUserText = trimmed
    .filter((m) => m.role === "user")
    .map((m) => m.text)
    .join("\n");
  const { system: baseSystem } = await buildSystemPrompt({ tier: viewer.tier, recentUserText, allUserText, projectType, tool });
  const system = withBrand(baseSystem);
  const contents: GeminiContent[] = trimmed.map((m) => ({ role: m.role, parts: [{ text: m.text }] }));

  const result = await streamWithFallback({
    thoughts: true,
    key,
    chain,
    system,
    contents,
    maxOutputTokens: maxTokensFor(kind),
    signal: req.signal,
  });

  if (!result.ok) {
    if (source === "taste") await refundTaste(userId);
    if (result.reason === "bad_key") {
      return source === "own"
        ? err(400, "bad_key", "Google לא מקבל את המפתח השמור. אפשר להחליף אותו בחיבור מחדש.")
        : err(503, "unavailable", "העוזר לא זמין כרגע. נסו שוב בעוד כמה דקות.");
    }
    if (result.reason === "quota") {
      return source === "own"
        ? err(429, "own_quota", "המכסה החינמית של המפתח שלך ב־Google נגמרה לעכשיו. היא מתחדשת לבד, בדרך כלל תוך דקה או עד מחר.")
        : err(429, "unavailable", "העוזר עמוס כרגע. נסו שוב בעוד דקה.");
    }
    if (result.reason === "blocked") return err(422, "blocked", "Google לא החזיר תשובה לבקשה הזאת. נסו לנסח אחרת.");
    return err(503, "unavailable", "כל המודלים לא זמינים כרגע. נסו שוב בעוד כמה דקות.");
  }

  return new Response(result.stream, {
    headers: {
      ...NO_STORE,
      "content-type": "text/plain; charset=utf-8",
      "x-content-type-options": "nosniff",
      "x-omek-level": encodeURIComponent(modelLabel(result.model)),
      "x-omek-source": source,
      "x-omek-remaining": String(remaining),
    },
  });
}
