import { NextResponse } from "next/server";
import { brandPromptBlock } from "@/lib/omek/brand/kit";
import { getBrandKit } from "@/lib/omek/brand/store";
import { z } from "zod";
import { NO_STORE } from "@/lib/omek/auth";
import { streamWithFallback, type GeminiContent } from "@/lib/omek/ai/gemini";
import { fitHistory } from "@/lib/omek/ai/conversations";
import { historyBudget, maxTokensFor, modelLabel } from "@/lib/omek/ai/models";
import { OR_PREFIX } from "@/lib/omek/ai/model-options";
import { openRouterChat } from "@/lib/omek/ai/openrouter-chat";
import { refundTaste } from "@/lib/omek/ai/quota";
import { openAiSession } from "@/lib/omek/ai/session";
import { buildSkillBuilderSystem } from "@/lib/omek/factory/builder";
import { checkSafety } from "@/lib/omek/factory/safety";
import { factoryReady, logSkillEvent } from "@/lib/omek/factory/store";
import { createServiceClient } from "@/lib/supabase";
import { getViewer } from "@/lib/omek/tiers";
import { clientIp, rateLimitAsync as rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const chatSchema = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "model"]), text: z.string().trim().min(1).max(120000) }))
    .min(1)
    .max(600),
  brandId: z.string().uuid().nullish(),
  model: z.string().max(120).nullish(),
});

function err(status: number, code: string, message: string) {
  return NextResponse.json({ error: code, message }, { status, headers: NO_STORE });
}

/** The skill builder chat. Streams plain text; model info rides in headers. */
export async function POST(req: Request) {
  const viewer = await getViewer(req);
  if (!viewer.signedIn || !viewer.user) return err(401, "signin", "צריך להתחבר כדי לבנות סקיל");
  const userId = viewer.user.id;

  const burst = await rateLimit(`os-skill:${userId}`, 10, 60_000);
  const ipBurst = await rateLimit(`os-skill-ip:${clientIp(req)}`, 30, 60_000);
  if (!burst.ok || !ipBurst.ok) return err(429, "slow_down", "רגע, יותר מדי הודעות בדקה. נסו שוב בעוד רגע.");

  const parsed = chatSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return err(400, "bad_input", "ההודעה ארוכה מדי או ריקה");
  const { messages, brandId, model } = parsed.data;
  const last = messages[messages.length - 1];
  if (last.role !== "user" || last.text.length > 12000) return err(400, "bad_input", "ההודעה האחרונה צריכה להיות שלך, עד 12,000 תווים");

  // Safety first: the request is checked before any model sees it.
  const verdict = checkSafety(last.text);
  if (!verdict.ok) {
    if (factoryReady()) {
      await logSkillEvent(createServiceClient(), { userId, action: "blocked", meta: { where: "builder", category: verdict.category } });
    }
    return err(422, "not_here", `את זה לא בונים כאן (${verdict.label}). אפשר לבנות כמעט כל דבר אחר: אתר, אפליקציה, משחק, סרטון או מותג.`);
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
      buildSystem: async (trimmed) =>
        withBrand(
          await buildSkillBuilderSystem({
            tier: viewer.tier,
            recentUserText: trimmed
              .filter((m) => m.role === "user")
              .slice(-3)
              .map((m) => m.text)
              .join("\n"),
          }),
        ),
      maxOutputTokens: 16384,
      signal: req.signal,
    });
  }

  const session = await openAiSession(userId, viewer.tier);
  if (!session.ok) return err(session.status, session.code, session.message);

  const { messages: trimmed } = fitHistory(messages, historyBudget(session.kind));

  const recentUserText = trimmed
    .filter((m) => m.role === "user")
    .slice(-3)
    .map((m) => m.text)
    .join("\n");
  const allUserText = trimmed
    .filter((m) => m.role === "user")
    .map((m) => m.text)
    .join("\n");
  const baseSystem = await buildSkillBuilderSystem({ tier: viewer.tier, recentUserText, allUserText });
  const system = withBrand(baseSystem);
  const contents: GeminiContent[] = trimmed.map((m) => ({ role: m.role, parts: [{ text: m.text }] }));

  const result = await streamWithFallback({
    thoughts: true,
    key: session.key,
    chain: session.chain,
    system,
    contents,
    // Skills are long documents: give them room above the chat default.
    maxOutputTokens: Math.max(maxTokensFor(session.kind), session.kind === "taste" ? 8192 : 16384),
    signal: req.signal,
  });

  if (!result.ok) {
    if (session.source === "taste") await refundTaste(userId);
    if (result.reason === "bad_key") {
      return session.source === "own"
        ? err(400, "bad_key", "Google לא מקבל את המפתח השמור. אפשר להחליף אותו בחיבור מחדש.")
        : err(503, "unavailable", "בונה הסקילים לא זמין כרגע. נסו שוב בעוד כמה דקות.");
    }
    if (result.reason === "quota") {
      return session.source === "own"
        ? err(429, "own_quota", "המכסה החינמית של המפתח שלך ב-Google נגמרה לעכשיו. היא מתחדשת לבד, בדרך כלל תוך דקה או עד מחר.")
        : err(429, "unavailable", "בונה הסקילים עמוס כרגע. נסו שוב בעוד דקה.");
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
      "x-omek-source": session.source,
      "x-omek-remaining": String(session.remaining),
    },
  });
}
