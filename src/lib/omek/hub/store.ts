import "server-only";
import { createServiceClient, hasSupabaseEnv } from "@/lib/supabase";
import { decryptSecret, encryptSecret } from "@/lib/omek/ai/crypto";
import { HUB_LIMITS, type HubChat, type HubChatSummary, type HubConnector, type HubMessage, type HubReminder } from "./types";

export function hubStoreReady(): boolean {
  return hasSupabaseEnv() && Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);
}

const db = () => createServiceClient();

/* ---------- chats ---------- */

export function chatTitle(messages: HubMessage[]): string {
  const first = messages.find((m) => m.role === "user")?.text.replace(/\s+/g, " ").trim() ?? "";
  if (!first) return "שיחה חדשה";
  return first.length > 60 ? `${first.slice(0, 57).trimEnd()}…` : first;
}

function cleanMessages(raw: unknown): HubMessage[] {
  if (!Array.isArray(raw)) return [];
  const out: HubMessage[] = [];
  for (const m of raw.slice(-HUB_LIMITS.messagesPerChat)) {
    const x = m as Partial<HubMessage> | null;
    if (!x || (x.role !== "user" && x.role !== "assistant") || typeof x.text !== "string") continue;
    out.push({
      role: x.role,
      text: x.text.slice(0, 200_000),
      images: Array.isArray(x.images) ? x.images.filter((u) => typeof u === "string" && /^https:\/\//.test(u)).slice(0, HUB_LIMITS.imagesPerMessage) : undefined,
      media: Array.isArray(x.media)
        ? x.media
            .filter((md) => md && (md.kind === "image" || md.kind === "video") && typeof md.url === "string" && /^https:\/\//.test(md.url))
            .slice(0, 24)
            .map((md) => ({ kind: md.kind, url: md.url, alt: typeof md.alt === "string" ? md.alt.slice(0, 300) : undefined }))
        : undefined,
      tools: Array.isArray(x.tools)
        ? x.tools.slice(0, 30).map((t) => ({
            id: String(t?.id ?? "").slice(0, 80),
            name: String(t?.name ?? "").slice(0, 80),
            label: String(t?.label ?? "").slice(0, 200),
            status: t?.status === "error" || t?.status === "denied" || t?.status === "ask" || t?.status === "running" ? t.status : "done",
            note: t?.note ? String(t.note).slice(0, 300) : undefined,
            detail: t?.detail ? String(t.detail).slice(0, 300) : undefined,
          }))
        : undefined,
      model: typeof x.model === "string" ? x.model.slice(0, 80) : undefined,
    });
  }
  return out;
}

export async function listChats(userId: string): Promise<HubChatSummary[]> {
  const { data } = await db().from("omek_ai_chats").select("id, title, agent, updated_at").eq("user_id", userId).order("updated_at", { ascending: false }).limit(100);
  return (data ?? []).map((r) => ({ id: r.id, title: r.title, agent: r.agent, updatedAt: r.updated_at }));
}

export async function getChat(userId: string, id: string): Promise<HubChat | null> {
  const { data } = await db().from("omek_ai_chats").select("id, title, agent, engine, messages, updated_at").eq("user_id", userId).eq("id", id).maybeSingle();
  if (!data) return null;
  return { id: data.id, title: data.title, agent: data.agent, engine: data.engine, updatedAt: data.updated_at, messages: cleanMessages(data.messages) };
}

/** Creates or replaces a chat (the browser owns the transcript). */
export async function saveChat(userId: string, chat: { id?: string | null; agent: string; engine: string | null; messages: HubMessage[] }): Promise<HubChatSummary | null> {
  const messages = cleanMessages(chat.messages);
  const row = { user_id: userId, title: chatTitle(messages), agent: chat.agent.slice(0, 40), engine: chat.engine?.slice(0, 160) ?? null, messages, updated_at: new Date().toISOString() };
  const q = chat.id
    ? db().from("omek_ai_chats").update(row).eq("user_id", userId).eq("id", chat.id).select("id, title, agent, updated_at").maybeSingle()
    : db().from("omek_ai_chats").insert(row).select("id, title, agent, updated_at").maybeSingle();
  const { data } = await q;
  return data ? { id: data.id, title: data.title, agent: data.agent, updatedAt: data.updated_at } : null;
}

export async function deleteChat(userId: string, id: string): Promise<boolean> {
  const { error } = await db().from("omek_ai_chats").delete().eq("user_id", userId).eq("id", id);
  return !error;
}

/* ---------- reminders ---------- */

export async function listReminders(userId: string, includeDone = false): Promise<HubReminder[]> {
  let q = db().from("omek_ai_reminders").select("id, text, due_at, done").eq("user_id", userId).order("due_at", { ascending: true }).limit(200);
  if (!includeDone) q = q.eq("done", false);
  const { data } = await q;
  return (data ?? []).map((r) => ({ id: r.id, text: r.text, dueAt: r.due_at, done: r.done }));
}

export async function createReminder(userId: string, text: string, dueAt: Date): Promise<HubReminder | null> {
  const { count } = await db().from("omek_ai_reminders").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("done", false);
  if ((count ?? 0) >= 500) return null;
  const { data } = await db()
    .from("omek_ai_reminders")
    .insert({ user_id: userId, text: text.slice(0, 500), due_at: dueAt.toISOString() })
    .select("id, text, due_at, done")
    .maybeSingle();
  return data ? { id: data.id, text: data.text, dueAt: data.due_at, done: data.done } : null;
}

export async function updateReminder(userId: string, id: string, patch: { done?: boolean; dueAt?: Date }): Promise<boolean> {
  const row: Record<string, unknown> = {};
  if (typeof patch.done === "boolean") row.done = patch.done;
  if (patch.dueAt) row.due_at = patch.dueAt.toISOString();
  const { error } = await db().from("omek_ai_reminders").update(row).eq("user_id", userId).eq("id", id);
  return !error;
}

export async function deleteReminder(userId: string, id: string): Promise<boolean> {
  const { error } = await db().from("omek_ai_reminders").delete().eq("user_id", userId).eq("id", id);
  return !error;
}

/* ---------- connectors ---------- */

export type ConnectorSecret = {
  header?: string;
  client?: Record<string, unknown>;
  tokens?: Record<string, unknown>;
  verifier?: string;
  discovery?: Record<string, unknown>;
  /** Callback URL the OAuth client was registered with. A different host must register again. */
  redirect?: string;
};

export type ConnectorRow = HubConnector & { userId: string; headerName: string | null; secret: ConnectorSecret; oauthState: string | null };

const CONNECTOR_COLS = "id, user_id, name, url, auth_type, header_name, secret_ciphertext, oauth_state, status, tools, enabled";

type RawConnector = {
  id: string;
  user_id: string;
  name: string;
  url: string;
  auth_type: HubConnector["authType"];
  header_name: string | null;
  secret_ciphertext: string | null;
  oauth_state: string | null;
  status: HubConnector["status"];
  tools: unknown;
  enabled: boolean;
};

function toConnector(r: RawConnector): ConnectorRow {
  let secret: ConnectorSecret = {};
  if (r.secret_ciphertext) {
    try {
      secret = JSON.parse(decryptSecret(r.secret_ciphertext) ?? "{}") as ConnectorSecret;
    } catch {
      secret = {};
    }
  }
  const tools = Array.isArray(r.tools) ? (r.tools as { name?: unknown; description?: unknown }[]) : [];
  return {
    id: r.id,
    userId: r.user_id,
    name: r.name,
    url: r.url,
    authType: r.auth_type,
    headerName: r.header_name,
    secret,
    oauthState: r.oauth_state,
    status: r.status,
    enabled: r.enabled,
    tools: tools.map((t) => ({ name: String(t.name ?? ""), description: String(t.description ?? "").slice(0, 400) })).filter((t) => t.name),
  };
}

export function publicConnector(c: ConnectorRow): HubConnector {
  return { id: c.id, name: c.name, url: c.url, authType: c.authType, status: c.status, enabled: c.enabled, tools: c.tools };
}

export async function listConnectors(userId: string): Promise<ConnectorRow[]> {
  const { data } = await db().from("omek_ai_connectors").select(CONNECTOR_COLS).eq("user_id", userId).order("created_at", { ascending: true }).limit(30);
  return ((data ?? []) as RawConnector[]).map(toConnector);
}

export async function getConnector(userId: string, id: string): Promise<ConnectorRow | null> {
  const { data } = await db().from("omek_ai_connectors").select(CONNECTOR_COLS).eq("user_id", userId).eq("id", id).maybeSingle();
  return data ? toConnector(data as RawConnector) : null;
}

export async function getConnectorByState(state: string): Promise<ConnectorRow | null> {
  const { data } = await db().from("omek_ai_connectors").select(CONNECTOR_COLS).eq("oauth_state", state).maybeSingle();
  return data ? toConnector(data as RawConnector) : null;
}

export async function insertConnector(
  userId: string,
  c: { name: string; url: string; authType: HubConnector["authType"]; headerName: string | null; secret: ConnectorSecret },
): Promise<ConnectorRow | null> {
  const { count } = await db().from("omek_ai_connectors").select("id", { count: "exact", head: true }).eq("user_id", userId);
  if ((count ?? 0) >= 30) return null;
  const { data } = await db()
    .from("omek_ai_connectors")
    .insert({
      user_id: userId,
      name: c.name.slice(0, 60),
      url: c.url,
      auth_type: c.authType,
      header_name: c.headerName,
      secret_ciphertext: encryptSecret(JSON.stringify(c.secret)),
    })
    .select(CONNECTOR_COLS)
    .maybeSingle();
  return data ? toConnector(data as RawConnector) : null;
}

export async function updateConnector(
  id: string,
  patch: { secret?: ConnectorSecret; oauthState?: string | null; status?: HubConnector["status"]; tools?: HubConnector["tools"]; enabled?: boolean },
): Promise<void> {
  const row: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.secret) row.secret_ciphertext = encryptSecret(JSON.stringify(patch.secret));
  if (patch.oauthState !== undefined) row.oauth_state = patch.oauthState;
  if (patch.status) row.status = patch.status;
  if (patch.tools) row.tools = patch.tools.slice(0, 200);
  if (typeof patch.enabled === "boolean") row.enabled = patch.enabled;
  await db().from("omek_ai_connectors").update(row).eq("id", id);
}

export async function deleteConnector(userId: string, id: string): Promise<boolean> {
  const { error } = await db().from("omek_ai_connectors").delete().eq("user_id", userId).eq("id", id);
  return !error;
}

/* ---------- media ---------- */

const BUCKET = "omek-ai-media";
const EXT: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif" };

/** Stores generated or uploaded media; returns its public URL (unguessable path). */
export async function storeMedia(userId: string, bytes: Uint8Array, mime: string): Promise<string | null> {
  const ext = EXT[mime];
  if (!ext || bytes.byteLength > 20 * 1024 * 1024) return null;
  const path = `${userId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await db().storage.from(BUCKET).upload(path, bytes, { contentType: mime, upsert: false });
  if (error) return null;
  return db().storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

/** Only our own bucket's URLs are fetched server-side (no SSRF through image refs). */
export function isOwnMediaUrl(url: string): boolean {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!base) return false;
  try {
    const u = new URL(url);
    return u.origin === new URL(base).origin && u.pathname.startsWith(`/storage/v1/object/public/${BUCKET}/`);
  } catch {
    return false;
  }
}

export async function fetchOwnMedia(url: string): Promise<{ mime: string; base64: string } | null> {
  if (!isOwnMediaUrl(url)) return null;
  try {
    const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(20_000) });
    if (!res.ok) return null;
    const mime = (res.headers.get("content-type") || "image/png").split(";")[0];
    const buf = Buffer.from(await res.arrayBuffer());
    return { mime, base64: buf.toString("base64") };
  } catch {
    return null;
  }
}
