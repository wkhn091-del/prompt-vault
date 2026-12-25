import "server-only";
import { NextResponse } from "next/server";
import { NO_STORE } from "@/lib/omek/auth";
import type { AccessTier } from "../types";
import { listProviderModels, streamProvider, type KeyedProvider } from "./architect-providers";
import { fitHistory, type ChatMessage } from "./conversations";
import type { GeminiContent, StreamResult } from "./gemini";
import { getProviderKey, getProviderStatuses, getUserKey } from "./keys";
import { localClaudeAvailable, streamLocalClaude } from "./local-claude";
import {
  AUTO_MODEL,
  LOCAL_CLAUDE,
  PROVIDERS,
  SUBSCRIPTIONS,
  parseModelId,
  subscriptionTarget,
  type ProviderId,
  type SubscriptionTarget,
} from "./model-options";
import { chainFor, chainKindForTier, historyBudget, intersectAvailable } from "./models";
import { openRouterChat } from "./openrouter-chat";

/** Auto prefers the user's own paid keys in this order, then falls back to Gemini. */
export const AUTO_ORDER: Exclude<KeyedProvider, "openrouter">[] = ["anthropic", "openai", "xai"];

const PACKAGE_BUDGET = 80_000;

function err(status: number, code: string, message: string, provider?: ProviderId) {
  return NextResponse.json({ error: code, message, provider }, { status, headers: NO_STORE });
}

function providerName(p: ProviderId): string {
  return PROVIDERS.find((x) => x.id === p)?.name ?? p;
}

function streamResponse(stream: ReadableStream<Uint8Array>, label: string): Response {
  return new Response(stream, {
    headers: {
      ...NO_STORE,
      "content-type": "text/plain; charset=utf-8",
      "x-content-type-options": "nosniff",
      "x-omek-level": encodeURIComponent(label),
      "x-omek-source": "own",
      "x-omek-remaining": "-1",
    },
  });
}

function failure(result: Extract<StreamResult, { ok: false }>, provider: ProviderId): Response {
  const name = providerName(provider);
  if (result.reason === "bad_key") return err(400, "bad_provider_key", `${name} לא מקבל את המפתח השמור. אפשר להחליף אותו בחלון הספקים.`, provider);
  if (result.reason === "quota") {
    return err(402, "provider_credits", `אין מספיק קרדיט או מכסה ב-${name} כרגע. אפשר להטעין שם, לחכות דקה או לבחור מודל חינמי.`, provider);
  }
  if (result.reason === "blocked") return err(422, "blocked", "המודל לא החזיר תשובה לבקשה הזאת. נסו לנסח אחרת או לבחור מודל אחר.");
  return err(503, "unavailable", `${name} לא זמין כרגע. נסו שוב בעוד כמה דקות או בחרו מודל אחר.`, provider);
}

type RouteOpts = {
  req: Request;
  userId: string;
  tier: AccessTier;
  model: string | null | undefined;
  messages: ChatMessage[];
  buildSystem: (trimmed: ChatMessage[]) => Promise<string>;
  maxOutputTokens: number;
  signal?: AbortSignal;
};

function toContents(trimmed: ChatMessage[]): GeminiContent[] {
  return trimmed.map((m) => ({ role: m.role, parts: [{ text: m.text }] }));
}

/** Everything the chat site needs to answer as the architect, in one paste. */
export function buildPackage(system: string, trimmed: ChatMessage[], target: SubscriptionTarget): string {
  const site = SUBSCRIPTIONS.find((s) => s.id === target)?.site ?? "the assistant";
  const history = trimmed.slice(0, -1);
  const last = trimmed[trimmed.length - 1]?.text ?? "";
  const parts = [
    `You are running inside ${site} on behalf of the Omek OS architect. Follow the instructions below exactly, and answer only the final request. Keep every block format (titles, fences, markers) exactly as the instructions define, so the answer can be pasted back into Omek OS.`,
    "",
    "=== INSTRUCTIONS ===",
    system,
  ];
  if (history.length) {
    parts.push("", "=== CONVERSATION SO FAR ===");
    for (const m of history) parts.push("", m.role === "user" ? "[USER]" : "[ASSISTANT]", m.text);
  }
  parts.push("", "=== FINAL REQUEST (answer this) ===", last);
  return parts.join("\n");
}

async function runDirect(opts: RouteOpts, provider: ProviderId, modelId: string): Promise<Response> {
  const kind = chainKindForTier(opts.tier);
  const { messages: trimmed } = fitHistory(opts.messages, historyBudget(kind));
  const system = await opts.buildSystem(trimmed);
  const contents = toContents(trimmed);

  if (provider === "gemini") {
    const own = await getUserKey(opts.userId);
    if (!own) return err(402, "need_provider_key", "המודל הזה רץ על מפתח Gemini אישי (חינם). חברו אותו בחלון הספקים.", "gemini");
    const fallback = intersectAvailable(chainFor(kind), own.models).filter((m) => m !== modelId);
    const result = await streamProvider({
      provider,
      key: own.key,
      models: [modelId, ...fallback],
      system,
      contents,
      maxOutputTokens: opts.maxOutputTokens,
      signal: opts.signal,
    });
    if (!result.ok) return failure(result, provider);
    return streamResponse(result.stream, result.model);
  }

  const key = await getProviderKey(opts.userId, provider as KeyedProvider);
  if (!key) return err(402, "need_provider_key", `כדי להשתמש במודל הזה, חברו מפתח ${providerName(provider)} בחלון הספקים.`, provider);
  const listed = await listProviderModels(provider as KeyedProvider, key);
  const label = (listed.ok && listed.models.find((m) => m.id === modelId)?.name) || modelId;
  const result = await streamProvider({
    provider,
    key,
    models: [modelId],
    system,
    contents,
    maxOutputTokens: opts.maxOutputTokens,
    signal: opts.signal,
  });
  if (!result.ok) return failure(result, provider);
  return streamResponse(result.stream, label);
}

/** Auto: the strongest model on the user's own paid keys. Null = use the Gemini default. */
async function runAuto(opts: RouteOpts): Promise<Response | null> {
  const statuses = await getProviderStatuses(opts.userId);
  const connected = AUTO_ORDER.filter((p) => statuses[p].hasKey);
  if (!connected.length) return null;
  const kind = chainKindForTier(opts.tier);
  const { messages: trimmed } = fitHistory(opts.messages, historyBudget(kind));
  const system = await opts.buildSystem(trimmed);
  const contents = toContents(trimmed);
  for (const provider of connected) {
    const key = await getProviderKey(opts.userId, provider);
    if (!key) continue;
    const listed = await listProviderModels(provider, key);
    if (!listed.ok || !listed.models.length) continue;
    const top = listed.models.slice(0, 2);
    const result = await streamProvider({
      provider,
      key,
      models: top.map((m) => m.id),
      system,
      contents,
      maxOutputTokens: opts.maxOutputTokens,
      signal: opts.signal,
    });
    if (result.ok) return streamResponse(result.stream, top.find((m) => m.id === result.model)?.name ?? result.model);
  }
  return null;
}

/**
 * Routes one architect / skill-builder turn by the chosen model.
 * Returns null when the caller should run its default Gemini path.
 */
export async function routeArchitectChat(opts: RouteOpts): Promise<Response | null> {
  const model = opts.model ?? AUTO_MODEL;

  const target = subscriptionTarget(model);
  if (target) {
    const { messages: trimmed } = fitHistory(opts.messages, PACKAGE_BUDGET);
    const system = await opts.buildSystem(trimmed);
    return NextResponse.json({ package: buildPackage(system, trimmed, target), target }, { headers: NO_STORE });
  }

  if (model === LOCAL_CLAUDE) {
    if (!(await localClaudeAvailable(opts.req))) {
      return err(400, "local_unavailable", "Claude Code המקומי זמין רק כשהאתר רץ על localhost ו-Claude Code מותקן במחשב.");
    }
    const { messages: trimmed } = fitHistory(opts.messages, historyBudget("pro"));
    const system = await opts.buildSystem(trimmed);
    const result = await streamLocalClaude({ system, contents: toContents(trimmed), signal: opts.signal });
    if (!result.ok) {
      return result.reason === "quota"
        ? err(402, "local_quota", "המכסה של המנוי ב-Claude Code נגמרה כרגע. נסו שוב אחר כך או בחרו מודל אחר.")
        : err(503, "unavailable", "Claude Code במחשב הזה לא החזיר תשובה. ודאו שהוא מחובר (claude בטרמינל) ונסו שוב.");
    }
    return streamResponse(result.stream, "Claude Code (מקומי)");
  }

  const parsed = parseModelId(model);
  if (parsed?.provider === "openrouter") {
    return openRouterChat({
      userId: opts.userId,
      tier: opts.tier,
      modelId: parsed.modelId,
      messages: opts.messages,
      buildSystem: opts.buildSystem,
      maxOutputTokens: opts.maxOutputTokens,
      signal: opts.signal,
    });
  }
  if (parsed) return runDirect(opts, parsed.provider, parsed.modelId);

  if (model === AUTO_MODEL) return runAuto(opts);
  return err(400, "bad_model", "המודל הזה לא מוכר. בחרו מודל מהרשימה.");
}
