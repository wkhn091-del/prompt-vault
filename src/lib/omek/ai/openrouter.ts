import "server-only";
import type { GeminiContent, StreamResult } from "./gemini";
import { THOUGHT_CLOSE, THOUGHT_OPEN } from "./stream-protocol";

const BASE = "https://openrouter.ai/api/v1";
const IDLE_MS = 60_000;
const MAX_CONTINUATIONS = 3;
const CONTINUE_BEFORE_MS = 220_000;
const CONTINUE_PROMPT =
  "המשך בדיוק מהתו שבו נעצרת. אל תחזור על שום דבר שכבר כתבת, בלי הקדמה ובלי סיכום. אם נעצרת בתוך בלוק קוד, המשך בתוכו.";

/** The free router OpenRouter maintains: always picks a free model that is up. */
export const FREE_ROUTER = "openrouter/free";

export type OrModel = {
  id: string;
  name: string;
  created: number;
  context: number;
  free: boolean;
  reasoning: boolean;
};

type RawModel = {
  id: string;
  name?: string;
  created?: number;
  context_length?: number;
  pricing?: { prompt?: string; completion?: string };
  architecture?: { output_modalities?: string[] };
  supported_parameters?: string[];
};

let cache: { at: number; models: OrModel[] } | null = null;

/** Public catalog, cached for an hour. Text-out chat models only. */
export async function listOpenRouterModels(): Promise<OrModel[]> {
  if (cache && Date.now() - cache.at < 3_600_000) return cache.models;
  try {
    const res = await fetch(`${BASE}/models`, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
    if (!res.ok) return cache?.models ?? [];
    const body = (await res.json()) as { data?: RawModel[] };
    const models = (body.data ?? [])
      .filter((m) => {
        const out = m.architecture?.output_modalities ?? ["text"];
        if (out.length !== 1 || out[0] !== "text") return false;
        if (/:(batch|tee|extended|beta)$/i.test(m.id) || m.id.startsWith("~")) return false;
        return !/guard|toolcall|embed|moderation|image|banana|lyria|audio|tts|ocr/i.test(m.id);
      })
      .map((m) => ({
        id: m.id,
        name: String(m.name ?? m.id)
          .replace(/^[^:]{1,40}:\s*/, "")
          .replace(/\s*\(free\)\s*$/i, ""),
        created: Number(m.created ?? 0),
        context: Number(m.context_length ?? 0),
        free: Number(m.pricing?.prompt ?? 1) === 0 && Number(m.pricing?.completion ?? 1) === 0,
        reasoning: (m.supported_parameters ?? []).includes("reasoning"),
      }));
    cache = { at: Date.now(), models };
    return models;
  } catch {
    return cache?.models ?? [];
  }
}

/** Families shown in the picker, strongest-known first. The newest model of each family wins. */
const FREE_FAMILIES = ["z-ai/glm", "nvidia/nemotron-3-ultra", "google/gemma-4-31b", "prime-intellect/intellect", "nvidia/nemotron-3.5-super", "recursive/flint", "deepseek/", "meta-llama/", "qwen/"];
const PREMIUM_FAMILIES = ["openai/gpt", "anthropic/claude", "google/gemini", "x-ai/grok", "deepseek/", "moonshotai/kimi", "qwen/", "mistralai/mistral"];

function newestPerFamily(models: OrModel[], families: string[], free: boolean, limit: number): OrModel[] {
  const out: OrModel[] = [];
  for (const fam of families) {
    const pick = models
      .filter((m) => m.free === free && m.id.startsWith(fam) && m.context >= 32_000 && !out.some((o) => o.id === m.id))
      .sort((a, b) => b.created - a.created)[0];
    if (pick) out.push(pick);
    if (out.length >= limit) break;
  }
  return out;
}

export async function pickerModels(): Promise<{ free: OrModel[]; premium: OrModel[] }> {
  const all = await listOpenRouterModels();
  return {
    free: newestPerFamily(all.filter((m) => m.id !== FREE_ROUTER), FREE_FAMILIES, true, 6),
    premium: newestPerFamily(all, PREMIUM_FAMILIES, false, 8),
  };
}

export async function findModel(id: string): Promise<OrModel | null> {
  if (id === FREE_ROUTER) return { id, name: "חינמי אוטומטי", created: 0, context: 200_000, free: true, reasoning: true };
  return (await listOpenRouterModels()).find((m) => m.id === id) ?? null;
}

/** Checks a key with OpenRouter. Never logs or returns the key. */
export async function verifyOpenRouterKey(key: string): Promise<"ok" | "bad_key" | "unavailable"> {
  try {
    const res = await fetch(`${BASE}/key`, {
      headers: { authorization: `Bearer ${key}` },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (res.status === 401 || res.status === 403) return "bad_key";
    return res.ok ? "ok" : "unavailable";
  } catch {
    return "unavailable";
  }
}

type Delta = { content?: string | null; reasoning?: string | null; reasoning_content?: string | null };
type Meta = { finish?: string };

async function* sse(res: Response, meta: Meta): AsyncGenerator<{ text: string; thought: boolean }> {
  const reader = res.body!.getReader();
  const dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let idx: number;
    while ((idx = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, idx).trim();
      buf = buf.slice(idx + 1);
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (!data || data === "[DONE]") continue;
      let json: { error?: unknown; choices?: { delta?: Delta; finish_reason?: string | null }[] };
      try {
        json = JSON.parse(data);
      } catch {
        continue;
      }
      if (json.error) throw new Error("upstream-error");
      const c = json.choices?.[0];
      if (c?.finish_reason) meta.finish = c.finish_reason;
      const thought = c?.delta?.reasoning ?? c?.delta?.reasoning_content;
      if (thought) yield { text: thought, thought: true };
      if (c?.delta?.content) yield { text: c.delta.content, thought: false };
    }
  }
}

/**
 * Streams one OpenRouter model (or the free router) in the same wire format as
 * Gemini: answer text plus thought chunks wrapped in THOUGHT_OPEN / THOUGHT_CLOSE.
 */
export async function streamOpenRouter(opts: {
  key: string;
  models: string[];
  system: string;
  contents: GeminiContent[];
  maxOutputTokens: number;
  signal?: AbortSignal;
}): Promise<StreamResult> {
  return streamChatCompletions({
    ...opts,
    url: `${BASE}/chat/completions`,
    headers: {
      authorization: `Bearer ${opts.key}`,
      "x-title": "Omek OS",
      "http-referer": process.env.NEXT_PUBLIC_APP_URL || "https://prompt-vault-tan.vercel.app",
    },
    extraBody: () => ({ temperature: 0.7, reasoning: { exclude: false } }),
  });
}

type ChatTurn = { role: "system" | "assistant" | "user"; content: string };

/**
 * Any OpenAI-compatible /chat/completions endpoint (OpenRouter, OpenAI, xAI),
 * with the same idle timeout, model fallback and length continuation.
 */
export async function streamChatCompletions(opts: {
  url: string;
  headers: Record<string, string>;
  models: string[];
  system: string;
  contents: GeminiContent[];
  maxOutputTokens: number;
  signal?: AbortSignal;
  /** Per-provider body fields (token limit name, temperature, reasoning…). */
  extraBody?: (model: string, maxTokens: number) => Record<string, unknown>;
}): Promise<StreamResult> {
  const startedAt = Date.now();
  const attempts: { model: string; status: number }[] = [];

  async function open(model: string, extra: { role: "assistant" | "user"; content: string }[], maxTokens = opts.maxOutputTokens) {
    const ctrl = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const bump = () => {
      clearTimeout(timer);
      timer = setTimeout(() => ctrl.abort(), IDLE_MS);
    };
    const onAbort = () => ctrl.abort();
    opts.signal?.addEventListener("abort", onAbort, { once: true });
    bump();
    const messages: ChatTurn[] = [
      { role: "system", content: opts.system },
      ...opts.contents.map((c) => ({ role: c.role === "model" ? ("assistant" as const) : ("user" as const), content: c.parts.map((p) => p.text).join("") })),
      ...extra,
    ];
    const res = await fetch(opts.url, {
      method: "POST",
      headers: { "content-type": "application/json", ...opts.headers },
      body: JSON.stringify({
        model,
        stream: true,
        max_tokens: maxTokens,
        ...(opts.extraBody?.(model, maxTokens) ?? {}),
        messages,
      }),
      cache: "no-store",
      signal: ctrl.signal,
    });
    const done = () => {
      clearTimeout(timer);
      opts.signal?.removeEventListener("abort", onAbort);
    };
    return { res, bump, done };
  }

  for (const model of opts.models) {
    if (opts.signal?.aborted) break;
    let conn: Awaited<ReturnType<typeof open>>;
    let maxTok = opts.maxOutputTokens;
    try {
      conn = await open(model, [], maxTok);
      // Some models cap output lower than we ask for: retry once with a safe limit.
      if (conn.res.status === 400 && maxTok > 4096) {
        conn.done();
        void conn.res.body?.cancel().catch(() => {});
        maxTok = 4096;
        conn = await open(model, [], maxTok);
      }
    } catch {
      attempts.push({ model, status: 0 });
      continue;
    }
    if (!conn.res.ok) {
      conn.done();
      attempts.push({ model, status: conn.res.status });
      if (conn.res.status === 401) return { ok: false, reason: "bad_key", attempts };
      continue;
    }

    let meta: Meta = {};
    let iter = sse(conn.res, meta);
    let first: IteratorResult<{ text: string; thought: boolean }>;
    try {
      first = await iter.next();
    } catch {
      conn.done();
      attempts.push({ model, status: 502 });
      continue;
    }
    if (first.done) {
      conn.done();
      attempts.push({ model, status: 204 });
      continue;
    }

    const enc = new TextEncoder();
    let written = "";
    let rounds = 0;
    const encode = (c: { text: string; thought: boolean }) => {
      if (c.thought) return enc.encode(`${THOUGHT_OPEN}${c.text}${THOUGHT_CLOSE}`);
      written += c.text;
      return enc.encode(c.text);
    };
    const resume = async (): Promise<boolean> => {
      if (rounds >= MAX_CONTINUATIONS || opts.signal?.aborted || Date.now() - startedAt > CONTINUE_BEFORE_MS) return false;
      rounds += 1;
      conn.done();
      try {
        const next = await open(
          model,
          written ? [{ role: "assistant", content: written }, { role: "user", content: CONTINUE_PROMPT }] : [],
          maxTok,
        );
        if (!next.res.ok) {
          next.done();
          return false;
        }
        conn = next;
        meta = {};
        iter = sse(next.res, meta);
        return true;
      } catch {
        return false;
      }
    };

    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        conn.bump();
        controller.enqueue(encode(first.value));
      },
      async pull(controller) {
        for (;;) {
          try {
            const next = await iter.next();
            if (!next.done) {
              conn.bump();
              controller.enqueue(encode(next.value));
              return;
            }
            if (meta.finish === "length" && (await resume())) continue;
            conn.done();
            controller.close();
            return;
          } catch {
            if (await resume()) continue;
            conn.done();
            controller.enqueue(enc.encode("\n\n[התשובה נקטעה באמצע. אפשר לכתוב 'תמשיך'.]"));
            controller.close();
            return;
          }
        }
      },
      cancel() {
        conn.done();
        void iter.return(undefined);
      },
    });
    attempts.push({ model, status: 200 });
    return { ok: true, model, stream, attempts };
  }

  const statuses = attempts.map((a) => a.status);
  if (statuses.some((s) => s === 402)) return { ok: false, reason: "quota", attempts };
  if (statuses.some((s) => s === 429)) return { ok: false, reason: "quota", attempts };
  if (statuses.some((s) => s === 204)) return { ok: false, reason: "blocked", attempts };
  return { ok: false, reason: "unavailable", attempts };
}
