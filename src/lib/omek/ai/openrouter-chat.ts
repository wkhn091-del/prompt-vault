import "server-only";
import { NextResponse } from "next/server";
import { NO_STORE } from "@/lib/omek/auth";
import type { AccessTier } from "../types";
import { fitHistory, type ChatMessage } from "./conversations";
import type { GeminiContent } from "./gemini";
import { getProviderKey } from "./keys";
import { historyBudget, tasteLimit } from "./models";
import { FREE_ROUTER, findModel, streamOpenRouter } from "./openrouter";
import { refundTaste, takeTaste } from "./quota";

function err(status: number, code: string, message: string) {
  return NextResponse.json({ error: code, message }, { status, headers: NO_STORE });
}

export function siteOpenRouterKey(): string | null {
  const k = process.env.OPENROUTER_API_KEY?.trim();
  return k ? k : null;
}

/**
 * Runs one chat turn on an OpenRouter model and returns the streaming Response.
 * Own key first. The site key runs free models for everyone (counted on the
 * daily taste), and paid models only for admins.
 */
export async function openRouterChat(opts: {
  userId: string;
  tier: AccessTier;
  modelId: string;
  messages: ChatMessage[];
  buildSystem: (trimmed: ChatMessage[]) => Promise<string>;
  maxOutputTokens: number;
  signal?: AbortSignal;
}): Promise<Response> {
  const model = await findModel(opts.modelId);
  if (!model) return err(400, "bad_model", "המודל הזה כבר לא זמין. בחרו מודל אחר מהרשימה.");

  const own = await getProviderKey(opts.userId, "openrouter");
  let key: string;
  let source: "own" | "taste" = "own";
  let remaining = -1;
  if (own) {
    key = own;
  } else {
    const site = siteOpenRouterKey();
    if (!site || (!model.free && opts.tier !== "admin")) {
      return err(
        402,
        "need_openrouter_key",
        model.free
          ? "כדי להשתמש במודלים החינמיים, חברו מפתח OpenRouter אישי (חינם, דקה אחת)."
          : `${model.name} הוא מודל בתשלום. חברו מפתח OpenRouter אישי כדי להשתמש בו.`,
      );
    }
    const limit = tasteLimit(opts.tier);
    const take = await takeTaste(opts.userId, limit);
    if (!take.allowed) {
      return err(402, "taste_over", "נגמרו שאלות הטעימה להיום. חברו מפתח OpenRouter אישי וחינמי כדי להמשיך.");
    }
    key = site;
    source = "taste";
    remaining = Math.max(0, limit - take.used);
  }

  const kind = source === "taste" ? "taste" : opts.tier === "admin" || opts.tier === "pro" ? "pro" : opts.tier === "course" ? "course" : "free";
  const budget = Math.min(historyBudget(kind), Math.max(20_000, Math.floor(model.context * 2.5)));
  const { messages: trimmed } = fitHistory(opts.messages, budget);
  const system = await opts.buildSystem(trimmed);
  const contents: GeminiContent[] = trimmed.map((m) => ({ role: m.role, parts: [{ text: m.text }] }));

  const chain = model.free && model.id !== FREE_ROUTER ? [model.id, FREE_ROUTER] : [model.id];
  const result = await streamOpenRouter({
    key,
    models: chain,
    system,
    contents,
    maxOutputTokens: opts.maxOutputTokens,
    signal: opts.signal,
  });

  if (!result.ok) {
    if (source === "taste") await refundTaste(opts.userId);
    if (result.reason === "bad_key") {
      return source === "own"
        ? err(400, "bad_openrouter_key", "OpenRouter לא מקבל את המפתח השמור. אפשר להחליף אותו בחיבור מחדש.")
        : err(503, "unavailable", "המודל לא זמין כרגע. נסו שוב בעוד כמה דקות.");
    }
    if (result.reason === "quota") {
      return model.free
        ? err(429, "unavailable", "המודלים החינמיים עמוסים כרגע. נסו שוב בעוד דקה או בחרו מודל אחר.")
        : err(402, "or_credits", "אין מספיק קרדיט בחשבון OpenRouter למודל הזה. אפשר להטעין שם או לבחור מודל חינמי.");
    }
    if (result.reason === "blocked") return err(422, "blocked", "המודל לא החזיר תשובה לבקשה הזאת. נסו לנסח אחרת או לבחור מודל אחר.");
    return err(503, "unavailable", "המודל לא זמין כרגע. נסו שוב בעוד כמה דקות או בחרו מודל אחר.");
  }

  const used = result.model === model.id ? model.name : "חינמי אוטומטי";
  return new Response(result.stream, {
    headers: {
      ...NO_STORE,
      "content-type": "text/plain; charset=utf-8",
      "x-content-type-options": "nosniff",
      "x-omek-level": encodeURIComponent(used),
      "x-omek-source": source,
      "x-omek-remaining": String(remaining),
    },
  });
}
