"use client";

import { authFetch } from "@/lib/auth-fetch";
import type { ModelOption, ModelsResponse, SubscriptionTarget } from "@/lib/omek/ai/model-options";
import { splitThoughts } from "@/lib/omek/ai/stream-protocol";
import { COUNCIL_AGENTS, type CouncilAgentId, type CouncilEntry, type DeliverableId, type VideoSpec } from "@/lib/omek/council";

export const BRIDGE_URL = "http://127.0.0.1:4789";

export type BridgeProvider = "claude" | "codex" | "gemini";
export type BridgeTool = {
  id: string;
  label: string;
  subscription: string | null;
  installed: boolean;
  version: string | null;
  auth: "yes" | "unknown";
};
export type BridgeHealth = {
  ok: true;
  version: string;
  platform: string;
  tools: Record<BridgeProvider | "ffmpeg" | "remotion", BridgeTool>;
  capabilities: { chat: BridgeProvider[]; render: boolean; remotion: boolean; remotionReady?: boolean; workspace?: boolean };
};
export type BridgeModel = { provider: BridgeProvider; model: string; label: string; subscription: string | null };
export type BridgeState =
  | { status: "checking" }
  | { status: "offline" }
  | { status: "online"; health: BridgeHealth; models: BridgeModel[] };

export class CouncilError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

async function withTimeout<T>(ms: number, run: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await run(ctrl.signal);
  } finally {
    clearTimeout(t);
  }
}

/** Is the bridge running on this computer, and what did it find? */
export async function probeBridge(refresh = false): Promise<BridgeState> {
  try {
    return await withTimeout(2500, async (signal) => {
      const h = await fetch(`${BRIDGE_URL}/health${refresh ? "?refresh=1" : ""}`, { signal, cache: "no-store" });
      if (!h.ok) return { status: "offline" };
      const health = (await h.json()) as BridgeHealth;
      const m = await fetch(`${BRIDGE_URL}/models`, { signal, cache: "no-store" });
      const models = m.ok ? ((await m.json()) as { models: BridgeModel[] }).models : [];
      return { status: "online", health, models };
    });
  } catch {
    return { status: "offline" };
  }
}

/* ---------- sources: where each agent's turn runs ---------- */

/** "bridge:<provider>:<model>" | "cloud:<model option id>" | "manual:<target>" */
export type SourceId = string;

export const MANUAL_TARGETS: { id: SubscriptionTarget; label: string }[] = [
  { id: "claude", label: "Claude" },
  { id: "chatgpt", label: "ChatGPT" },
  { id: "gemini", label: "Gemini" },
];

export function parseSource(id: SourceId):
  | { kind: "bridge"; provider: BridgeProvider; model: string }
  | { kind: "cloud"; model: string }
  | { kind: "manual"; target: SubscriptionTarget }
  | null {
  if (id.startsWith("bridge:")) {
    const [, provider, ...rest] = id.split(":");
    if (provider === "claude" || provider === "codex" || provider === "gemini") return { kind: "bridge", provider, model: rest.join(":") || "default" };
    return null;
  }
  if (id.startsWith("cloud:")) return { kind: "cloud", model: id.slice(6) };
  if (id.startsWith("manual:")) {
    const t = id.slice(7);
    if (t === "claude" || t === "chatgpt" || t === "gemini") return { kind: "manual", target: t };
  }
  return null;
}

/** Cloud models the user can run right now (subscription hand-off has its own manual mode here). */
export function cloudOptions(models: ModelsResponse | null): ModelOption[] {
  if (!models) return [];
  return models.options.filter((o) => o.available && o.group !== "subscription" && !o.id.startsWith("lock:"));
}

export function sourceLabel(id: SourceId, bridge: BridgeState, models: ModelsResponse | null): string {
  const s = parseSource(id);
  if (!s) return "לא נבחר";
  if (s.kind === "manual") return `ידני · ${MANUAL_TARGETS.find((t) => t.id === s.target)?.label}`;
  if (s.kind === "bridge") {
    const m = bridge.status === "online" ? bridge.models.find((x) => x.provider === s.provider && x.model === s.model) : null;
    return m?.label ?? `${s.provider} · ${s.model}`;
  }
  const o = models?.options.find((x) => x.id === s.model);
  return o ? (o.id === "auto" ? "אוטומטי (ענן)" : o.label) : s.model;
}

type Family = (typeof COUNCIL_AGENTS)[number]["prefers"][number];
const BRIDGE_FAMILY: Record<BridgeProvider, Family> = { claude: "claude", codex: "openai", gemini: "gemini" };
const GROUP_FAMILY: Partial<Record<string, Family>> = { anthropic: "claude", openai: "openai", xai: "xai", gemini: "gemini" };
const MANUAL_FAMILY: Record<Family, SubscriptionTarget> = { claude: "claude", openai: "chatgpt", xai: "chatgpt", gemini: "gemini" };

function familyOf(o: ModelOption): Family | null {
  const g = GROUP_FAMILY[o.group];
  if (g) return g;
  const s = `${o.id} ${o.label}`.toLowerCase();
  if (s.includes("claude")) return "claude";
  if (s.includes("gpt") || s.includes("openai")) return "openai";
  if (s.includes("grok")) return "xai";
  if (s.includes("gemini")) return "gemini";
  return null;
}

/**
 * Picks a source per agent: the user's subscriptions on the bridge first, then
 * a connected cloud key of the preferred family, then cloud auto, then manual.
 */
export function defaultSources(bridge: BridgeState, models: ModelsResponse | null): Record<CouncilAgentId, SourceId> {
  const cloud = cloudOptions(models);
  const out = {} as Record<CouncilAgentId, SourceId>;
  for (const a of COUNCIL_AGENTS) {
    let pick: SourceId | null = null;
    for (const fam of a.prefers) {
      if (bridge.status === "online") {
        const p = (Object.keys(BRIDGE_FAMILY) as BridgeProvider[]).find((k) => BRIDGE_FAMILY[k] === fam && bridge.health.capabilities.chat.includes(k));
        if (p) {
          pick = `bridge:${p}:default`;
          break;
        }
      }
      const c = cloud.find((o) => o.group !== "auto" && o.group !== "local" && o.tags.includes("yours") && familyOf(o) === fam);
      if (c) {
        pick = `cloud:${c.id}`;
        break;
      }
    }
    if (!pick && bridge.status === "online" && bridge.health.capabilities.chat.length) pick = `bridge:${bridge.health.capabilities.chat[0]}:default`;
    if (!pick && cloud.some((o) => o.id === "auto")) pick = "cloud:auto";
    out[a.id] = pick ?? `manual:${MANUAL_FAMILY[a.prefers[0]]}`;
  }
  return out;
}

/** Still valid after the bridge or the key list changed? */
export function sourceUsable(id: SourceId, bridge: BridgeState, models: ModelsResponse | null): boolean {
  const s = parseSource(id);
  if (!s) return false;
  if (s.kind === "manual") return true;
  if (s.kind === "bridge") return bridge.status === "online" && bridge.models.some((m) => m.provider === s.provider && m.model === s.model);
  return cloudOptions(models).some((o) => o.id === s.model);
}

/* ---------- running one turn ---------- */

async function readError(res: Response): Promise<CouncilError> {
  const body = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
  return new CouncilError(body.error || `http_${res.status}`, body.message || "משהו השתבש. נסו שוב.");
}

/** One turn on the user's own subscription, through the bridge (SSE). */
export async function streamBridgeTurn(opts: {
  provider: BridgeProvider;
  model: string;
  system: string;
  user: string;
  signal: AbortSignal;
  onText: (full: string) => void;
}): Promise<string> {
  let res: Response;
  try {
    res = await fetch(`${BRIDGE_URL}/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ provider: opts.provider, model: opts.model, systemPrompt: opts.system, messages: [{ role: "user", content: opts.user }] }),
      signal: opts.signal,
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new CouncilError("bridge_offline", "ה-Bridge לא עונה. ודאו שהחלון שלו פתוח (npm run bridge) ונסו שוב.");
  }
  if (!res.ok || !res.body) throw await readError(res);
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i: number;
    while ((i = buf.indexOf("\n\n")) >= 0) {
      const block = buf.slice(0, i);
      buf = buf.slice(i + 2);
      const event = /^event: (.+)$/m.exec(block)?.[1];
      const data = /^data: (.*)$/m.exec(block)?.[1];
      if (!event || !data) continue;
      const payload = JSON.parse(data) as { t?: string; code?: string; message?: string };
      if (event === "delta" && payload.t) {
        text += payload.t;
        opts.onText(text);
      } else if (event === "error") {
        throw new CouncilError(payload.code || "cli_error", payload.message || "הכלי במחשב לא החזיר תשובה.");
      }
    }
  }
  if (!text.trim()) throw new CouncilError("empty", "לא הגיעה תשובה מהמנוי. נסו שוב או בחרו מודל אחר.");
  return text;
}

/** One turn on the cloud, through /api/os/council. */
export async function streamCloudTurn(opts: {
  model: string;
  agent: CouncilAgentId;
  deliverable: DeliverableId;
  task: string;
  round: number;
  note: string | null;
  entries: CouncilEntry[];
  signal: AbortSignal;
  onText: (full: string) => void;
}): Promise<{ text: string; level: string | null }> {
  // Free cloud models sometimes queue forever without sending a byte.
  const idle = new AbortController();
  let timer = 0;
  const arm = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => idle.abort(), CLOUD_IDLE_MS);
  };
  const signal = AbortSignal.any([opts.signal, idle.signal]);
  arm();
  try {
    return await readCloud(opts, signal, arm);
  } catch (e) {
    if (idle.signal.aborted && !opts.signal.aborted) {
      throw new CouncilError("timeout", `המודל לא הגיב ${CLOUD_IDLE_MS / 1000} שניות. בחרו לסוכן הזה מודל אחר ונסו שוב.`);
    }
    throw e;
  } finally {
    window.clearTimeout(timer);
  }
}

const CLOUD_IDLE_MS = 90_000;

async function readCloud(
  opts: Parameters<typeof streamCloudTurn>[0],
  signal: AbortSignal,
  arm: () => void,
): Promise<{ text: string; level: string | null }> {
  const res = await authFetch("/api/os/council", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      agent: opts.agent,
      deliverable: opts.deliverable,
      task: opts.task,
      round: opts.round,
      note: opts.note,
      model: opts.model,
      entries: opts.entries.map(({ agent, modelLabel, text, round }) => ({ agent, modelLabel, text, round })),
    }),
    signal,
  });
  arm();
  if (!res.ok || !res.body) throw await readError(res);
  if (res.headers.get("content-type")?.includes("application/json")) {
    throw new CouncilError("handoff", "המודל הזה עובד דרך המנוי באתר שלו. בחרו לסוכן הזה מצב ידני.");
  }
  const level = res.headers.get("x-omek-level");
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let raw = "";
  let answer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    arm();
    raw += dec.decode(value, { stream: true });
    answer = splitThoughts(raw).answer;
    opts.onText(answer);
  }
  if (!answer.trim()) throw new CouncilError("empty", "לא הגיעה תשובה. נסו שוב או בחרו מודל אחר.");
  return { text: answer, level: level ? decodeURIComponent(level) : null };
}

/** MP4 on the user's computer: Remotion when a project is set up, else FFmpeg title cards. */
export async function renderOnBridge(opts: { spec: VideoSpec | null; remotionCode: string | null; engine: "auto" | "ffmpeg" }): Promise<{ url: string; engine: string }> {
  let res: Response;
  try {
    res = await fetch(`${BRIDGE_URL}/render-video`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ spec: opts.spec, remotionCode: opts.remotionCode, engine: opts.engine }),
    });
  } catch {
    throw new CouncilError("bridge_offline", "ה-Bridge לא עונה. ודאו שהחלון שלו פתוח ונסו שוב.");
  }
  if (!res.ok) throw await readError(res);
  const body = (await res.json()) as { url: string; engine: string };
  return body;
}

/* ---------- local history ---------- */

export type CouncilSession = {
  id: string;
  task: string;
  deliverable: DeliverableId;
  entries: CouncilEntry[];
  round: number;
  at: number;
};

const HISTORY_KEY = "omek-council-v1";
const HISTORY_MAX = 10;

export function loadHistory(): CouncilSession[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    const list = raw ? (JSON.parse(raw) as CouncilSession[]) : [];
    return Array.isArray(list) ? list.filter((s) => s && s.id && Array.isArray(s.entries)) : [];
  } catch {
    return [];
  }
}

/** Newest first; drops the oldest sessions when the browser storage is full. */
export function saveSession(session: CouncilSession): CouncilSession[] {
  let list = [session, ...loadHistory().filter((s) => s.id !== session.id)].slice(0, HISTORY_MAX);
  while (list.length) {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
      return list;
    } catch {
      list = list.slice(0, -1);
    }
  }
  return [];
}

export function deleteSession(id: string): CouncilSession[] {
  const list = loadHistory().filter((s) => s.id !== id);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
  } catch {
    /* ignore */
  }
  return list;
}
