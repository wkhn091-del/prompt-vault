import "server-only";
import { fingerprint } from "./crypto";
import { listModels as listGeminiModels, streamWithFallback, type GeminiContent, type StreamResult } from "./gemini";
import { streamChatCompletions, streamOpenRouter } from "./openrouter";
import type { ProviderId } from "./model-options";
import { THOUGHT_CLOSE, THOUGHT_OPEN } from "./stream-protocol";

/**
 * Provider adapters for the architect: list every model a key can use,
 * verify keys, and stream one reply in the shared wire format
 * (answer text + thoughts wrapped in THOUGHT_OPEN / THOUGHT_CLOSE).
 * Keys only pass through here for one request; they are never logged.
 */

export type DirectModel = { id: string; name: string; created: number };

/** Providers with a plain API key stored in omek_ai_provider_keys. */
export type KeyedProvider = Exclude<ProviderId, "gemini">;

export const KEY_SHAPES: Record<KeyedProvider, { re: RegExp; hint: string }> = {
  openrouter: { re: /^sk-or-[A-Za-z0-9_-]{20,200}$/, hint: "מפתח OpenRouter תקין מתחיל ב-sk-or-" },
  anthropic: { re: /^sk-ant-[A-Za-z0-9_-]{20,300}$/, hint: "מפתח Anthropic תקין מתחיל ב-sk-ant-" },
  openai: { re: /^sk-[A-Za-z0-9_-]{20,300}$/, hint: "מפתח OpenAI תקין מתחיל ב-sk- (למשל sk-proj-)" },
  xai: { re: /^xai-[A-Za-z0-9_-]{20,300}$/, hint: "מפתח xAI תקין מתחיל ב-xai-" },
};

const ANTHROPIC = "https://api.anthropic.com/v1";
const OPENAI = "https://api.openai.com/v1";
const XAI = "https://api.x.ai/v1";
const ANTHROPIC_VERSION = "2023-06-01";

const IDLE_MS = 60_000;
const MAX_CONTINUATIONS = 3;
const CONTINUE_BEFORE_MS = 220_000;
const CONTINUE_PROMPT =
  "המשך בדיוק מהתו שבו נעצרת. אל תחזור על שום דבר שכבר כתבת, בלי הקדמה ובלי סיכום. אם נעצרת בתוך בלוק קוד, המשך בתוכו.";

// ─── Listing ────────────────────────────────────────────────────────────────

type Listed = { ok: true; models: DirectModel[] } | { ok: false; reason: "bad_key" | "unavailable" };

const listCache = new Map<string, { at: number; models: DirectModel[] }>();
const LIST_TTL = 10 * 60_000;

function prettyOpenAi(id: string): string {
  return id
    .replace(/^gpt-/i, "GPT-")
    .replace(/^chatgpt-/i, "ChatGPT-")
    .replace(/-(mini|nano|turbo|latest|chat)\b/gi, (_m, w: string) => ` ${w[0].toUpperCase()}${w.slice(1)}`);
}

function prettyGrok(id: string): string {
  return id.replace(/^grok-/i, "Grok ").replace(/-/g, " ");
}

function prettyGemini(id: string): string {
  return id
    .replace(/^gemini-/i, "Gemini ")
    .split("-")
    .map((w) => (/^\d/.test(w) ? w : w[0].toUpperCase() + w.slice(1)))
    .join(" ");
}

/** OpenAI lists everything (audio, images, embeddings…); keep chat-completions text models. */
function openAiChatModel(id: string): boolean {
  if (!/^(gpt-|o\d|chatgpt-)/i.test(id)) return false;
  if (/audio|realtime|tts|transcribe|image|search|embedding|instruct|moderation|whisper|dall-e|codex|computer-use|deep-research|-pro\b/i.test(id)) return false;
  // Dated snapshots duplicate the alias right above them.
  return !/-\d{4}-\d{2}-\d{2}$/.test(id) && !/-\d{4}$/.test(id);
}

async function fetchList(provider: KeyedProvider | "gemini", key: string): Promise<Listed> {
  if (provider === "gemini") {
    const r = await listGeminiModels(key);
    if (!r.ok) return r;
    return {
      ok: true,
      models: r.models
        .filter((m) => !/tts|image|embedding|live|audio|native|robotics|computer/i.test(m))
        .map((m) => ({ id: m, name: prettyGemini(m), created: versionScore(m) })),
    };
  }
  if (provider === "openrouter") return { ok: false, reason: "unavailable" };
  const url = provider === "anthropic" ? `${ANTHROPIC}/models?limit=100` : provider === "openai" ? `${OPENAI}/models` : `${XAI}/models`;
  const headers: Record<string, string> =
    provider === "anthropic" ? { "x-api-key": key, "anthropic-version": ANTHROPIC_VERSION } : { authorization: `Bearer ${key}` };
  try {
    const res = await fetch(url, { headers, cache: "no-store", signal: AbortSignal.timeout(12_000) });
    if (res.status === 401 || res.status === 403) return { ok: false, reason: "bad_key" };
    if (!res.ok) return { ok: false, reason: "unavailable" };
    const body = (await res.json()) as { data?: { id: string; display_name?: string; created?: number; created_at?: string }[] };
    const data = body.data ?? [];
    if (provider === "anthropic") {
      return {
        ok: true,
        models: data.map((m) => ({ id: m.id, name: m.display_name || m.id, created: m.created_at ? Date.parse(m.created_at) / 1000 : 0 })),
      };
    }
    if (provider === "openai") {
      return {
        ok: true,
        models: data.filter((m) => openAiChatModel(m.id)).map((m) => ({ id: m.id, name: prettyOpenAi(m.id), created: Number(m.created ?? 0) })),
      };
    }
    return {
      ok: true,
      models: data
        .filter((m) => /^grok/i.test(m.id) && !/image|imagine|video|vision$/i.test(m.id))
        .map((m) => ({ id: m.id, name: prettyGrok(m.id), created: Number(m.created ?? 0) })),
    };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

/** Every model this key can use, strongest first. Cached per key for 10 minutes. */
export async function listProviderModels(provider: KeyedProvider | "gemini", key: string): Promise<Listed> {
  const ck = `${provider}:${fingerprint(key)}`;
  const hit = listCache.get(ck);
  if (hit && Date.now() - hit.at < LIST_TTL) return { ok: true, models: hit.models };
  const r = await fetchList(provider, key);
  if (r.ok) {
    const models = rankModels(r.models);
    listCache.set(ck, { at: Date.now(), models });
    return { ok: true, models };
  }
  return r;
}

export async function verifyProviderKey(provider: KeyedProvider, key: string): Promise<"ok" | "bad_key" | "unavailable"> {
  const r = await fetchList(provider, key);
  if (!r.ok) return r.reason;
  return r.models.length ? "ok" : "unavailable";
}

// ─── Ranking (what "auto" picks) ────────────────────────────────────────────

/** Rough version number from an id: "claude-opus-5-2" → 5.2, "gpt-6.3" → 6.3. */
function versionScore(id: string): number {
  const m = id.match(/(\d+)(?:[.-](\d))?(?!\d)/);
  return m ? Number(m[1]) + Number(m[2] ?? 0) / 10 : 0;
}

/** Bigger is stronger: flagship tier first, then newer. */
export function strength(m: DirectModel): number {
  const id = m.id.toLowerCase();
  let tier = 2;
  if (/opus|ultra|argon|-pro\b|pro-preview|heavy/.test(id)) tier = 3;
  else if (/haiku|mini|nano|lite|flash-8b|fast|small|tiny/.test(id)) tier = 1;
  else if (/flash/.test(id)) tier = 1.5;
  return tier * 1_000 + versionScore(id) * 10 + m.created / 1e10;
}

export function rankModels(models: DirectModel[]): DirectModel[] {
  return [...models].sort((a, b) => strength(b) - strength(a));
}

// ─── Streaming ──────────────────────────────────────────────────────────────

type AnthropicMsg = { role: "user" | "assistant"; content: string };

/** Anthropic needs strictly alternating turns that start with the user. */
function toAnthropic(contents: GeminiContent[]): AnthropicMsg[] {
  const out: AnthropicMsg[] = [];
  for (const c of contents) {
    const role = c.role === "model" ? "assistant" : "user";
    const text = c.parts.map((p) => p.text).join("");
    if (!text.trim()) continue;
    const last = out[out.length - 1];
    if (last && last.role === role) last.content += `\n\n${text}`;
    else out.push({ role, content: text });
  }
  while (out.length && out[0].role !== "user") out.shift();
  return out;
}

type AnthropicMeta = { stop?: string };

async function* anthropicSse(res: Response, meta: AnthropicMeta): AsyncGenerator<{ text: string; thought: boolean }> {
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
      let json: { type?: string; delta?: { type?: string; text?: string; thinking?: string; stop_reason?: string } };
      try {
        json = JSON.parse(line.slice(5).trim());
      } catch {
        continue;
      }
      if (json.type === "error") throw new Error("upstream-error");
      if (json.type === "message_delta" && json.delta?.stop_reason) meta.stop = json.delta.stop_reason;
      if (json.type === "content_block_delta") {
        if (json.delta?.type === "text_delta" && json.delta.text) yield { text: json.delta.text, thought: false };
        if (json.delta?.type === "thinking_delta" && json.delta.thinking) yield { text: json.delta.thinking, thought: true };
      }
    }
  }
}

async function streamAnthropic(opts: {
  key: string;
  models: string[];
  system: string;
  contents: GeminiContent[];
  maxOutputTokens: number;
  signal?: AbortSignal;
}): Promise<StreamResult> {
  const startedAt = Date.now();
  const attempts: { model: string; status: number }[] = [];
  const base = toAnthropic(opts.contents);

  async function open(model: string, messages: AnthropicMsg[], maxTokens: number) {
    const ctrl = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const bump = () => {
      clearTimeout(timer);
      timer = setTimeout(() => ctrl.abort(), IDLE_MS);
    };
    const onAbort = () => ctrl.abort();
    opts.signal?.addEventListener("abort", onAbort, { once: true });
    bump();
    const res = await fetch(`${ANTHROPIC}/messages`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": opts.key, "anthropic-version": ANTHROPIC_VERSION },
      body: JSON.stringify({ model, max_tokens: maxTokens, system: opts.system, messages, stream: true }),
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
    let maxTok = opts.maxOutputTokens;
    let conn: Awaited<ReturnType<typeof open>>;
    try {
      conn = await open(model, base, maxTok);
      if (conn.res.status === 400 && maxTok > 4096) {
        conn.done();
        void conn.res.body?.cancel().catch(() => {});
        maxTok = 4096;
        conn = await open(model, base, maxTok);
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

    let meta: AnthropicMeta = {};
    let iter = anthropicSse(conn.res, meta);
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
        const msgs: AnthropicMsg[] = written
          ? [...base, { role: "assistant", content: written }, { role: "user", content: CONTINUE_PROMPT }]
          : base;
        const next = await open(model, msgs, maxTok);
        if (!next.res.ok) {
          next.done();
          return false;
        }
        conn = next;
        meta = {};
        iter = anthropicSse(next.res, meta);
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
            if (meta.stop === "max_tokens" && (await resume())) continue;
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
  if (statuses.some((s) => s === 402 || s === 429 || s === 529)) return { ok: false, reason: "quota", attempts };
  if (statuses.some((s) => s === 204)) return { ok: false, reason: "blocked", attempts };
  return { ok: false, reason: "unavailable", attempts };
}

/** OpenAI reasoning models (o-series, GPT-5+) take max_completion_tokens and no custom temperature. */
function openAiBody(model: string, maxTokens: number): Record<string, unknown> {
  const reasoning = /^(o\d|gpt-[5-9]|gpt-\d{2})/i.test(model);
  return reasoning ? { max_tokens: undefined, max_completion_tokens: maxTokens } : { temperature: 0.7 };
}

/** Streams one reply from the chosen provider; `models` is a fallback chain within it. */
export async function streamProvider(opts: {
  provider: ProviderId;
  key: string;
  models: string[];
  system: string;
  contents: GeminiContent[];
  maxOutputTokens: number;
  signal?: AbortSignal;
}): Promise<StreamResult> {
  const { provider, key, models, system, contents, maxOutputTokens, signal } = opts;
  switch (provider) {
    case "gemini":
      return streamWithFallback({ key, chain: models, system, contents, maxOutputTokens, signal, thoughts: true });
    case "openrouter":
      return streamOpenRouter({ key, models, system, contents, maxOutputTokens, signal });
    case "anthropic":
      return streamAnthropic({ key, models, system, contents, maxOutputTokens, signal });
    case "openai":
      return streamChatCompletions({
        url: `${OPENAI}/chat/completions`,
        headers: { authorization: `Bearer ${key}` },
        models,
        system,
        contents,
        maxOutputTokens,
        signal,
        extraBody: openAiBody,
      });
    case "xai":
      return streamChatCompletions({
        url: `${XAI}/chat/completions`,
        headers: { authorization: `Bearer ${key}` },
        models,
        system,
        contents,
        maxOutputTokens,
        signal,
        extraBody: () => ({ temperature: 0.7 }),
      });
  }
}
