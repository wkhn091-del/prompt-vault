import { NextResponse } from "next/server";
import { z } from "zod";
import { NO_STORE } from "@/lib/omek/auth";
import { routeArchitectChat } from "@/lib/omek/ai/architect-chat";
import { streamWithFallback } from "@/lib/omek/ai/gemini";
import { getUserKey } from "@/lib/omek/ai/keys";
import { chainFor, chainKindForTier, intersectAvailable, maxTokensFor, modelLabel, tasteLimit } from "@/lib/omek/ai/models";
import { refundTaste, takeTaste } from "@/lib/omek/ai/quota";
import { buildCouncilTurn } from "@/lib/omek/council";
import { getViewer } from "@/lib/omek/tiers";
import { clientIp, rateLimitAsync as rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const AGENT = z.enum(["architect", "critic", "creative", "director"]);

const schema = z.object({
  agent: AGENT,
  deliverable: z.enum(["site", "video", "app", "campaign"]),
  task: z.string().trim().min(3).max(4000),
  round: z.number().int().min(1).max(12),
  note: z.string().trim().max(2000).nullish(),
  model: z.string().max(120).nullish(),
  entries: z
    .array(
      z.object({
        agent: AGENT,
        modelLabel: z.string().max(120),
        text: z.string().max(120_000),
        round: z.number().int().min(1).max(12),
      }),
    )
    .max(60),
});

function err(status: number, code: string, message: string) {
  return NextResponse.json({ error: code, message }, { status, headers: NO_STORE });
}

/**
 * One war-room turn on the cloud: the role prompt is built here (never taken
 * from the client), then the turn runs through the same router as the
 * architect — the user's keys, OpenRouter, Gemini or local Claude Code.
 */
export async function POST(req: Request) {
  const viewer = await getViewer(req);
  if (!viewer.signedIn || !viewer.user) return err(401, "signin", "כדי להריץ את הצוות בענן צריך להתחבר. אפשר גם לעבוד עם ה-Bridge או ידנית בלי חשבון.");
  const userId = viewer.user.id;

  const burst = await rateLimit(`os-council:${userId}`, 24, 60_000);
  const ipBurst = await rateLimit(`os-council-ip:${clientIp(req)}`, 48, 60_000);
  if (!burst.ok || !ipBurst.ok) return err(429, "slow_down", "רגע, יותר מדי תורות בדקה. נסו שוב בעוד רגע.");

  let parsed;
  try {
    parsed = schema.safeParse(await req.json());
  } catch {
    return err(400, "bad_json", "בקשה לא תקינה");
  }
  if (!parsed.success) return err(400, "bad_input", "המשימה ריקה או ארוכה מדי");
  const { agent, deliverable, task, round, note, model, entries } = parsed.data;

  const turn = buildCouncilTurn({ agent, deliverable, task, entries, round, note });
  const messages = [{ role: "user" as const, text: turn.user }];
  const kind = chainKindForTier(viewer.tier);

  const routed = await routeArchitectChat({
    req,
    userId,
    tier: viewer.tier,
    model,
    messages,
    buildSystem: async () => turn.system,
    maxOutputTokens: maxTokensFor(kind),
    signal: req.signal,
  });
  if (routed) return routed;

  // Auto with no paid key connected: the user's free Gemini key, else the studio's daily taste.
  const own = await getUserKey(userId);
  let key: string;
  let chain: string[];
  let source: "own" | "taste" = "own";
  if (own) {
    key = own.key;
    chain = intersectAvailable(chainFor(kind), own.models);
  } else {
    const sk = process.env.GEMINI_API_KEY?.trim();
    if (!sk) return err(402, "need_key", "כדי להריץ בענן, חברו מפתח (Gemini חינמי, OpenRouter או אחר) או עברו ל-Bridge / עבודה ידנית.");
    const take = await takeTaste(userId, tasteLimit(viewer.tier));
    if (!take.allowed) return err(402, "taste_over", "נגמרו תורות הטעימה להיום. חברו מפתח Gemini חינמי, הפעילו את ה-Bridge, או עברו לעבודה ידנית.");
    key = sk;
    chain = chainFor("taste");
    source = "taste";
  }
  const result = await streamWithFallback({
    thoughts: false,
    key,
    chain,
    system: turn.system,
    contents: [{ role: "user", parts: [{ text: turn.user }] }],
    maxOutputTokens: maxTokensFor(source === "taste" ? "taste" : kind),
    signal: req.signal,
  });
  if (!result.ok) {
    if (source === "taste") await refundTaste(userId);
    if (result.reason === "quota") return err(429, "quota", "המכסה של Gemini נגמרה לעכשיו. נסו שוב בעוד דקה או בחרו מודל אחר.");
    if (result.reason === "bad_key") return err(400, "bad_key", "Google לא מקבל את המפתח השמור. אפשר להחליף אותו בחלון הספקים.");
    return err(503, "unavailable", "המודל לא זמין כרגע. נסו שוב בעוד רגע או בחרו מודל אחר.");
  }
  return new Response(result.stream, {
    headers: {
      ...NO_STORE,
      "content-type": "text/plain; charset=utf-8",
      "x-content-type-options": "nosniff",
      "x-omek-level": encodeURIComponent(modelLabel(result.model)),
      "x-omek-source": source,
    },
  });
}
