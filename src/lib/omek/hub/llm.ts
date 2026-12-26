import "server-only";
import { listProviderModels, type KeyedProvider } from "@/lib/omek/ai/architect-providers";
import { getProviderKey, getProviderStatuses, getUserKey } from "@/lib/omek/ai/keys";
import { AUTO_MODEL, parseModelId, type ProviderId } from "@/lib/omek/ai/model-options";
import { chainFor, modelLabel } from "@/lib/omek/ai/models";
import { fetchOwnMedia } from "./store";
import { runTool, toolLabel, type ToolContext, type ToolSpec } from "./tools";
import { HUB_LIMITS, type HubEvent, type HubMessage } from "./types";

/* ---------- engine resolution ---------- */

export type Resolved = {
  provider: ProviderId;
  key: string;
  model: string;
  label: string;
  /** Running on the studio's key (counts against the daily taste). */
  site: boolean;
};

const AUTO_ORDER: Exclude<KeyedProvider, "openrouter">[] = ["anthropic", "openai", "xai"];
const SITE_FALLBACK = ["gemini-3.5-flash-lite"];

/** "auto": every engine the user can run, best first; the chat falls through on quota errors. */
export async function resolveEngines(userId: string, engine: string): Promise<Resolved[] | { error: string; message: string }> {
  if (engine !== AUTO_MODEL && engine) {
    const one = await resolveEngine(userId, engine);
    return "error" in one ? one : [one];
  }
  const out: Resolved[] = [];
  const st = await getProviderStatuses(userId);
  for (const p of AUTO_ORDER) {
    if (!st[p].hasKey) continue;
    const key = await getProviderKey(userId, p);
    if (!key) continue;
    const listed = await listProviderModels(p, key);
    if (listed.ok && listed.models[0]) out.push({ provider: p, key, model: listed.models[0].id, label: listed.models[0].name, site: false });
  }
  const own = await getUserKey(userId);
  if (own) {
    const listed = await listProviderModels("gemini", own.key);
    // Flash has a free tier on personal keys; Pro previews usually do not.
    const text = listed.ok ? listed.models.filter((m) => !/image|tts|live|audio|embed|robotics/i.test(m.id)) : [];
    const flash = text.find((m) => /flash/i.test(m.id) && !/lite/i.test(m.id));
    const lite = text.find((m) => /flash-lite/i.test(m.id));
    for (const m of [flash, lite]) if (m) out.push({ provider: "gemini", key: own.key, model: m.id, label: m.name, site: false });
    if (!flash && !lite) out.push({ provider: "gemini", key: own.key, model: SITE_FALLBACK[0], label: "Gemini Flash Lite", site: false });
  }
  const site = process.env.GEMINI_API_KEY?.trim();
  if (site) {
    for (const model of chainFor("taste").slice(0, 3)) out.push({ provider: "gemini", key: site, model, label: `${modelLabel(model)} (טעימה)`, site: true });
  }
  if (out.length) return out;
  return { error: "need_key", message: "חברו מפתח (Gemini חינמי, Claude, GPT או Grok) בחלון הספקים, או הפעילו את ה-Bridge כדי לעבוד עם המנויים שלכם." };
}

async function resolveEngine(userId: string, engine: string): Promise<Resolved | { error: string; message: string }> {
  const parsed = parseModelId(engine);
  if (!parsed) return { error: "bad_model", message: "המנוע הזה לא מוכר. בחרו מנוע מהרשימה." };
  if (parsed.provider === "gemini") {
    const own = await getUserKey(userId);
    if (!own) return { error: "need_key", message: "המודל הזה רץ על מפתח Gemini אישי (חינם). חברו אותו בחלון הספקים." };
    return { provider: "gemini", key: own.key, model: parsed.modelId, label: parsed.modelId, site: false };
  }
  const key = await getProviderKey(userId, parsed.provider as KeyedProvider);
  if (key) return { provider: parsed.provider, key, model: parsed.modelId, label: parsed.modelId, site: false };
  if (parsed.provider === "openrouter" && parsed.modelId.endsWith(":free") && process.env.OPENROUTER_API_KEY) {
    return { provider: "openrouter", key: process.env.OPENROUTER_API_KEY, model: parsed.modelId, label: parsed.modelId, site: true };
  }
  return { error: "need_key", message: "כדי להשתמש במנוע הזה צריך לחבר את המפתח שלו בחלון הספקים." };
}

/* ---------- transcript ---------- */

type Src = { mime: string; base64: string };
type Call = { id: string; name: string; args: Record<string, unknown>; raw: string; extra?: unknown };
type LMsg = { role: "user"; text: string; images: Src[] } | { role: "assistant"; text: string; calls: Call[] } | { role: "tool"; id: string; name: string; text: string };

async function toTranscript(messages: HubMessage[]): Promise<LMsg[]> {
  const lastUser = messages.map((m) => m.role).lastIndexOf("user");
  const out: LMsg[] = [];
  for (let i = 0; i < messages.length; i++) {
    const m = messages[i];
    const refs = [...(m.images ?? []), ...(m.media ?? []).filter((x) => x.kind === "image").map((x) => x.url)];
    const note = refs.length ? `\n\n${refs.map((u) => `[${m.role === "user" ? "attached" : "generated"} image: ${u}]`).join("\n")}` : "";
    if (m.role === "user") {
      const images = i === lastUser ? (await Promise.all((m.images ?? []).slice(0, HUB_LIMITS.imagesPerMessage).map(fetchOwnMedia))).filter((x): x is Src => Boolean(x)) : [];
      out.push({ role: "user", text: `${m.text}${note}`, images });
    } else if (m.text.trim() || note) {
      out.push({ role: "assistant", text: `${m.text}${note}`, calls: [] });
    }
  }
  while (out.length && out[0].role !== "user") out.shift();
  return out;
}

/* ---------- wire formats ---------- */

const BASE: Record<Exclude<ProviderId, "anthropic">, string> = {
  openai: "https://api.openai.com/v1",
  xai: "https://api.x.ai/v1",
  openrouter: "https://openrouter.ai/api/v1",
  gemini: "https://generativelanguage.googleapis.com/v1beta/openai",
};

function openAiMessages(system: string, msgs: LMsg[]): unknown[] {
  const out: unknown[] = [{ role: "system", content: system }];
  for (const m of msgs) {
    if (m.role === "user") {
      out.push({
        role: "user",
        content: m.images.length
          ? [{ type: "text", text: m.text }, ...m.images.map((s) => ({ type: "image_url", image_url: { url: `data:${s.mime};base64,${s.base64}` } }))]
          : m.text,
      });
    } else if (m.role === "assistant") {
      out.push({
        role: "assistant",
        content: m.text || null,
        ...(m.calls.length
          ? {
              tool_calls: m.calls.map((c) => ({
                id: c.id,
                type: "function",
                function: { name: c.name, arguments: c.raw || JSON.stringify(c.args) },
                ...(c.extra ? { extra_content: c.extra } : {}),
              })),
            }
          : {}),
      });
    } else out.push({ role: "tool", tool_call_id: m.id, content: m.text });
  }
  return out;
}

function anthropicMessages(msgs: LMsg[]): unknown[] {
  const out: { role: "user" | "assistant"; content: unknown[] }[] = [];
  const push = (role: "user" | "assistant", block: unknown) => {
    const last = out[out.length - 1];
    if (last && last.role === role) last.content.push(block);
    else out.push({ role, content: [block] });
  };
  for (const m of msgs) {
    if (m.role === "user") {
      if (m.text) push("user", { type: "text", text: m.text });
      for (const s of m.images) push("user", { type: "image", source: { type: "base64", media_type: s.mime, data: s.base64 } });
    } else if (m.role === "assistant") {
      if (m.text) push("assistant", { type: "text", text: m.text });
      for (const c of m.calls) push("assistant", { type: "tool_use", id: c.id, name: c.name, input: c.args });
    } else push("user", { type: "tool_result", tool_use_id: m.id, content: m.text });
  }
  return out;
}

/** Aborts a turn when the provider goes quiet (overloaded models can hang without an error). */
type Idle = { signal: AbortSignal; arm: () => void; fired: () => boolean; stop: () => void };

function idleGuard(parent: AbortSignal, firstMs: number, ms: number): Idle {
  const ctrl = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let fired = false;
  const start = (wait: number) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      fired = true;
      ctrl.abort();
    }, wait);
  };
  const arm = () => start(ms);
  start(firstMs);
  return { signal: AbortSignal.any([parent, ctrl.signal]), arm, fired: () => fired, stop: () => clearTimeout(timer) };
}

async function* sseData(res: Response, idle: Idle): AsyncGenerator<string> {
  const reader = res.body!.getReader();
  const dec = new TextDecoder();
  let buf = "";
  try {
    for (;;) {
      if (idle.signal.aborted) return;
      const { done, value } = await reader.read();
      idle.arm();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let i: number;
      while ((i = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (line.startsWith("data:")) yield line.slice(5).trim();
      }
    }
  } finally {
    reader.releaseLock();
  }
}

type TurnResult = { text: string; calls: Call[] } | { error: number; message: string };

function parseArgs(raw: string): Record<string, unknown> {
  try {
    const v = JSON.parse(raw || "{}");
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

async function upstreamError(res: Response): Promise<string> {
  const t = await res.text().catch(() => "");
  try {
    const j = JSON.parse(t) as { error?: { message?: string } | string };
    return (typeof j.error === "string" ? j.error : j.error?.message) || t.slice(0, 200);
  } catch {
    return t.slice(0, 200);
  }
}

async function openAiTurn(r: Resolved, system: string, msgs: LMsg[], tools: ToolSpec[], emit: (e: HubEvent) => void, idle: Idle): Promise<TurnResult> {
  const reasoning = r.provider === "openai" && /^(o\d|gpt-[5-9]|gpt-\d{2})/i.test(r.model);
  const body: Record<string, unknown> = {
    model: r.model,
    messages: openAiMessages(system, msgs),
    stream: true,
    ...(tools.length ? { tools: tools.map((t) => ({ type: "function", function: { name: t.name, description: t.description, parameters: t.parameters } })) } : {}),
    ...(reasoning ? { max_completion_tokens: 16_000 } : { max_tokens: 8192 }),
  };
  const headers: Record<string, string> = { authorization: `Bearer ${r.key}`, "content-type": "application/json" };
  if (r.provider === "openrouter") Object.assign(headers, { "http-referer": "https://prompt-vault-tan.vercel.app", "x-title": "Omek AI" });
  const res = await fetch(`${BASE[r.provider as Exclude<ProviderId, "anthropic">]}/chat/completions`, { method: "POST", headers, body: JSON.stringify(body), signal: idle.signal });
  if (!res.ok || !res.body) return { error: res.status, message: await upstreamError(res) };
  let text = "";
  const parts = new Map<number, { id: string; name: string; raw: string; extra?: unknown }>();
  for await (const data of sseData(res, idle)) {
    if (data === "[DONE]") break;
    let j: {
      choices?: { delta?: { content?: string; tool_calls?: { index?: number; id?: string; extra_content?: unknown; function?: { name?: string; arguments?: string } }[] } }[];
      error?: { message?: string };
    };
    try {
      j = JSON.parse(data);
    } catch {
      continue;
    }
    if (j.error) return { error: 502, message: j.error.message ?? "upstream error" };
    const d = j.choices?.[0]?.delta;
    if (!d) continue;
    if (d.content) {
      text += d.content;
      emit({ t: "text", d: d.content });
    }
    for (const tc of d.tool_calls ?? []) {
      const idx = tc.index ?? parts.size;
      const cur = parts.get(idx) ?? { id: "", name: "", raw: "" };
      if (tc.id) cur.id = tc.id;
      // Gemini thought signatures must be sent back with the call.
      if (tc.extra_content) cur.extra = tc.extra_content;
      if (tc.function?.name) cur.name += tc.function.name;
      if (tc.function?.arguments) cur.raw += tc.function.arguments;
      parts.set(idx, cur);
    }
  }
  const calls = [...parts.values()]
    .filter((c) => c.name)
    .map((c, i) => ({ id: c.id || `call_${Date.now()}_${i}`, name: c.name, raw: c.raw, args: parseArgs(c.raw), extra: c.extra }));
  return { text, calls };
}

async function anthropicTurn(r: Resolved, system: string, msgs: LMsg[], tools: ToolSpec[], emit: (e: HubEvent) => void, idle: Idle): Promise<TurnResult> {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": r.key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model: r.model,
      max_tokens: 8192,
      system,
      messages: anthropicMessages(msgs),
      stream: true,
      ...(tools.length ? { tools: tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.parameters })) } : {}),
    }),
    signal: idle.signal,
  });
  if (!res.ok || !res.body) return { error: res.status, message: await upstreamError(res) };
  let text = "";
  const blocks = new Map<number, { id: string; name: string; raw: string }>();
  for await (const data of sseData(res, idle)) {
    let j: { type?: string; index?: number; content_block?: { type?: string; id?: string; name?: string }; delta?: { type?: string; text?: string; partial_json?: string }; error?: { message?: string } };
    try {
      j = JSON.parse(data);
    } catch {
      continue;
    }
    if (j.type === "error") return { error: 502, message: j.error?.message ?? "upstream error" };
    if (j.type === "content_block_start" && j.content_block?.type === "tool_use") blocks.set(j.index ?? 0, { id: j.content_block.id ?? "", name: j.content_block.name ?? "", raw: "" });
    if (j.type === "content_block_delta") {
      if (j.delta?.type === "text_delta" && j.delta.text) {
        text += j.delta.text;
        emit({ t: "text", d: j.delta.text });
      } else if (j.delta?.type === "input_json_delta" && j.delta.partial_json) {
        const b = blocks.get(j.index ?? 0);
        if (b) b.raw += j.delta.partial_json;
      }
    }
  }
  const calls = [...blocks.values()].filter((b) => b.name).map((b) => ({ id: b.id, name: b.name, raw: b.raw, args: parseArgs(b.raw) }));
  return { text, calls };
}

function errorFor(r: Resolved, status: number, message: string): { code: string; message: string } {
  const name = { anthropic: "Anthropic", openai: "OpenAI", xai: "xAI", gemini: "Gemini", openrouter: "OpenRouter" }[r.provider];
  if (status === 401 || status === 403) return { code: "bad_key", message: `${name} לא מקבל את המפתח השמור. אפשר להחליף אותו בחלון הספקים.` };
  if (status === 402 || status === 429) return { code: "credits", message: `אין מספיק קרדיט או מכסה ב-${name} כרגע. נסו שוב בעוד רגע או בחרו מנוע אחר.` };
  if (status === 404) return { code: "model", message: `המודל ${r.model} לא זמין ב-${name}. בחרו מודל אחר.` };
  if (status >= 500 || status === 0) return { code: "busy", message: `${name} עמוס כרגע או לא עונה. נסו שוב בעוד רגע או בחרו מנוע אחר.` };
  return { code: "upstream", message: `${name}: ${message || "שגיאה זמנית"}`.slice(0, 300) };
}

const FIRST_BYTE_MS = 25_000;
const IDLE_MS = 40_000;

export type AgentResult = { ok: true } | { ok: false; code: string; message: string; started: boolean };

/**
 * Runs one assistant turn with tools, streaming events through emit. A failure is
 * returned (not emitted) so the caller can fall through to another engine.
 */
export async function runAgent(opts: {
  resolved: Resolved;
  system: string;
  messages: HubMessage[];
  ctx: ToolContext;
  emit: (e: HubEvent) => void;
  signal: AbortSignal;
  /** Stop after the model asks for tools, so the browser can get the user's approval first. */
  deferTools?: boolean;
}): Promise<AgentResult> {
  const { resolved: r, system, ctx, signal } = opts;
  let started = false;
  const emit = (e: HubEvent) => {
    if (e.t === "text" || e.t === "tool" || e.t === "media") started = true;
    opts.emit(e);
  };
  emit({ t: "model", label: r.label });
  const msgs = await toTranscript(opts.messages);
  const turn = r.provider === "anthropic" ? anthropicTurn : openAiTurn;
  let tools = ctx.specs;
  const guarded = async (list: ToolSpec[]): Promise<TurnResult> => {
    const idle = idleGuard(signal, FIRST_BYTE_MS, IDLE_MS);
    try {
      return await turn(r, system, msgs, list, emit, idle);
    } catch (e) {
      if (idle.fired()) return { error: 504, message: "timeout" };
      if (signal.aborted) throw e;
      return { error: 0, message: String((e as Error)?.message || e) };
    } finally {
      idle.stop();
    }
  };
  for (let round = 0; round < HUB_LIMITS.toolRounds; round++) {
    let res = await guarded(tools);
    // A few models reject tools entirely; answer without them rather than failing.
    if ("error" in res && res.error === 400 && tools.length && /tool|function/i.test(res.message)) {
      tools = [];
      res = await guarded(tools);
    }
    if ("error" in res) return { ok: false, ...errorFor(r, res.error, res.message), started };
    if (!res.calls.length) return { ok: true };
    if (opts.deferTools) {
      for (const c of res.calls) opts.emit({ t: "call", call: { id: c.id, name: c.name, label: toolLabel(ctx, c.name, c.args), args: c.args } });
      return { ok: true };
    }
    msgs.push({ role: "assistant", text: res.text, calls: res.calls });
    if (res.text && !res.text.endsWith("\n")) emit({ t: "text", d: "\n\n" });
    for (const c of res.calls) {
      const id = c.id;
      emit({ t: "tool", tool: { id, name: c.name, label: toolLabel(ctx, c.name, c.args), status: "running" } });
      const out = await runTool(ctx, c.name, c.args);
      emit({ t: "tool", tool: { id, name: c.name, label: out.label, status: out.ok ? "done" : "error", note: out.ok ? undefined : out.result.slice(0, 200) } });
      for (const m of out.media) emit({ t: "media", media: m });
      msgs.push({ role: "tool", id, name: c.name, text: out.result });
    }
    if (signal.aborted) return { ok: true };
  }
  emit({ t: "text", d: "\n\n[עצרתי אחרי הרבה צעדים. כתבו 'תמשיך' אם צריך עוד.]" });
  return { ok: true };
}
