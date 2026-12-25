"use client";

import { authFetch } from "@/lib/auth-fetch";
import { BRIDGE_URL, type BridgeProvider } from "@/lib/omek/council-client";
import type { HubEvent, HubMedia, HubMessage, ImageEngine } from "./types";

export class HubError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export async function readError(res: Response): Promise<HubError> {
  const body = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
  return new HubError(body.error || `http_${res.status}`, body.message || "משהו השתבש. נסו שוב.");
}

export async function hubFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await authFetch(path, { ...init, headers: { "content-type": "application/json", ...(init?.headers ?? {}) } });
  if (!res.ok) throw await readError(res);
  return (await res.json()) as T;
}

export function timezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Jerusalem";
  } catch {
    return "Asia/Jerusalem";
  }
}

/** What the server needs from the transcript (no tool chips, no model labels). */
export function wireMessages(messages: HubMessage[]): Pick<HubMessage, "role" | "text" | "images" | "media">[] {
  return messages
    .filter((m) => m.text.trim() || m.images?.length || m.media?.length)
    .slice(-40)
    .map(({ role, text, images, media }) => ({ role, text: text.slice(0, 120_000), images, media }));
}

/** Cloud engines: server-side tool loop, NDJSON events. */
export async function streamCloud(opts: {
  engine: string;
  agent: string;
  imageEngine: ImageEngine;
  messages: HubMessage[];
  signal: AbortSignal;
  onEvent: (e: HubEvent) => void;
}): Promise<void> {
  const res = await authFetch("/api/os/hub/chat", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ engine: opts.engine, agent: opts.agent, imageEngine: opts.imageEngine, timezone: timezone(), messages: wireMessages(opts.messages) }),
    signal: opts.signal,
  });
  if (!res.ok || !res.body) throw await readError(res);
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i: number;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (!line) continue;
      try {
        opts.onEvent(JSON.parse(line) as HubEvent);
      } catch {
        /* partial line */
      }
    }
  }
}

/* ---------- subscriptions through the local Bridge ---------- */

type BridgeMsg = { role: "user" | "assistant"; content: string };

async function bridgeTurn(provider: BridgeProvider, model: string, system: string, messages: BridgeMsg[], signal: AbortSignal, onText: (full: string) => void): Promise<string> {
  let res: Response;
  try {
    res = await fetch(`${BRIDGE_URL}/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ provider, model, systemPrompt: system, messages }),
      signal,
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new HubError("bridge_offline", "ה-Bridge לא עונה. ודאו שהחלון שלו פתוח (npm run bridge) ונסו שוב.");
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
        onText(text);
      } else if (event === "error") throw new HubError(payload.code || "cli_error", payload.message || "הכלי במחשב לא החזיר תשובה.");
    }
  }
  return text;
}

const TOOL_BLOCK = /```tool\s*\n([\s\S]*?)(?:```|$)/;

/** Text without the tool request block (what the user should see). */
export function visibleText(raw: string): string {
  const i = raw.search(/```tool\s*(\n|$)/);
  return (i >= 0 ? raw.slice(0, i) : raw).trimEnd();
}

function toBridge(messages: HubMessage[]): BridgeMsg[] {
  return wireMessages(messages).map((m) => {
    const refs = [...(m.images ?? []), ...(m.media ?? []).map((x) => x.url)];
    const note = refs.length ? `\n\n${refs.map((u) => `[${m.role === "user" ? "attached" : "generated"} image: ${u}]`).join("\n")}` : "";
    return { role: m.role, content: `${m.text}${note}` || "(empty)" };
  });
}

/**
 * Subscription engines: the model asks for tools in a fenced block, the browser runs
 * them on the server (/api/os/hub/tool) and feeds the result back, up to 6 rounds.
 */
export async function streamBridge(opts: {
  provider: BridgeProvider;
  model: string;
  label: string;
  agent: string;
  imageEngine: ImageEngine;
  messages: HubMessage[];
  signal: AbortSignal;
  onEvent: (e: HubEvent) => void;
}): Promise<void> {
  const { system } = await hubFetch<{ system: string }>("/api/os/hub/tool", {
    method: "POST",
    body: JSON.stringify({ action: "prepare", agent: opts.agent, imageEngine: opts.imageEngine, timezone: timezone() }),
    signal: opts.signal,
  });
  opts.onEvent({ t: "model", label: opts.label });
  const convo = toBridge(opts.messages);
  let shown = "";
  for (let round = 0; round < 6; round++) {
    let sent = 0;
    const raw = await bridgeTurn(opts.provider, opts.model, system, convo, opts.signal, (full) => {
      const vis = visibleText(full);
      if (vis.length > sent) {
        opts.onEvent({ t: "text", d: vis.slice(sent) });
        sent = vis.length;
      }
    });
    shown += visibleText(raw);
    const m = TOOL_BLOCK.exec(raw);
    if (!m) {
      if (!shown.trim()) throw new HubError("empty", "לא הגיעה תשובה מהמנוי. נסו שוב או בחרו מנוע אחר.");
      return;
    }
    let call: { name?: string; arguments?: Record<string, unknown> } = {};
    try {
      call = JSON.parse(m[1].trim());
    } catch {
      convo.push({ role: "assistant", content: raw }, { role: "user", content: "TOOL_RESULT: invalid JSON in the tool block. Send it again as valid JSON." });
      continue;
    }
    const name = String(call.name ?? "");
    const id = `t${Date.now()}${round}`;
    opts.onEvent({ t: "tool", tool: { id, name, label: name, status: "running" } });
    const out = await hubFetch<{ result: string; media: HubMedia[]; label: string; ok: boolean }>("/api/os/hub/tool", {
      method: "POST",
      body: JSON.stringify({ action: "run", name, args: call.arguments ?? {}, imageEngine: opts.imageEngine, timezone: timezone() }),
      signal: opts.signal,
    }).catch((e: Error) => ({ result: `Tool error: ${e.message}`, media: [] as HubMedia[], label: name, ok: false }));
    opts.onEvent({ t: "tool", tool: { id, name, label: out.label, status: out.ok ? "done" : "error", note: out.ok ? undefined : out.result.slice(0, 200) } });
    for (const md of out.media) opts.onEvent({ t: "media", media: md });
    if (sent) opts.onEvent({ t: "text", d: "\n\n" });
    convo.push({ role: "assistant", content: raw }, { role: "user", content: `TOOL_RESULT (${name}):\n${out.result}` });
  }
}

/* ---------- attachments ---------- */

/** Downscales to at most 1600px and uploads; returns the stored URL. */
export async function uploadImage(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new HubError("bad_image", "אפשר לצרף רק תמונות.");
  const dataUrl = file.type === "image/gif" && file.size < 6_000_000 ? await asDataUrl(file) : await shrink(file);
  const { url } = await hubFetch<{ url: string }>("/api/os/hub/upload", { method: "POST", body: JSON.stringify({ dataUrl }) });
  return url;
}

function asDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new HubError("read", "לא הצלחנו לקרוא את הקובץ."));
    r.readAsDataURL(file);
  });
}

async function shrink(file: File): Promise<string> {
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) throw new HubError("bad_image", "לא הצלחנו לפתוח את התמונה.");
  const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  const png = file.type === "image/png" && canvas.width * canvas.height < 1_200_000;
  return canvas.toDataURL(png ? "image/png" : "image/jpeg", 0.88);
}

/* ---------- reminders ---------- */

export function calendarLink(text: string, dueAt: string): string {
  const start = new Date(dueAt);
  const end = new Date(start.getTime() + 30 * 60_000);
  const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const q = new URLSearchParams({ action: "TEMPLATE", text, dates: `${fmt(start)}/${fmt(end)}`, details: "נוצר ב-Omek AI" });
  return `https://calendar.google.com/calendar/render?${q}`;
}

/** datetime-local value → ISO with the browser's offset. */
export function localToIso(v: string): string | null {
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return null;
  const off = -d.getTimezoneOffset();
  const sign = off >= 0 ? "+" : "-";
  const pad = (n: number) => String(Math.floor(Math.abs(n))).padStart(2, "0");
  const local = new Date(d.getTime() + off * 60_000).toISOString().slice(0, 19);
  return `${local}${sign}${pad(off / 60)}:${pad(off % 60)}`;
}
