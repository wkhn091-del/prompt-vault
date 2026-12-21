import "server-only";
import { createServiceClient, hasSupabaseEnv } from "@/lib/supabase";

export const CHAT_VARIANTS = ["architect", "skills"] as const;
export type ChatVariant = (typeof CHAT_VARIANTS)[number];

export type ChatMessage = { role: "user" | "model"; text: string };

export type ConversationSummary = {
  id: string;
  variant: ChatVariant;
  title: string;
  messageCount: number;
  updatedAt: string;
};

export type Conversation = ConversationSummary & { messages: ChatMessage[]; projectType: string | null };

/** Per-user caps so one account cannot grow the table without bound. */
export const MAX_CONVERSATIONS = 200;
export const MAX_MESSAGES = 400;
export const MAX_TOTAL_CHARS = 1_500_000;

const TABLE = "omek_ai_conversations";

let missingUntil = 0;

function serviceReady(): boolean {
  return hasSupabaseEnv() && Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY) && Date.now() > missingUntil;
}

/** PostgREST reports a missing table as 42P01 / PGRST205; back off for a minute. */
function noteError(error: { code?: string } | null): void {
  if (error && (error.code === "42P01" || error.code === "PGRST205")) missingUntil = Date.now() + 60_000;
}

export function deriveTitle(messages: ChatMessage[]): string {
  const first = messages.find((m) => m.role === "user")?.text ?? "";
  const line = first.replace(/\s+/g, " ").trim();
  if (!line) return "שיחה חדשה";
  return line.length > 60 ? `${line.slice(0, 57).trimEnd()}…` : line;
}

/** Keeps the newest messages within the per-conversation caps. */
export function clampMessages(messages: ChatMessage[]): ChatMessage[] {
  const out: ChatMessage[] = [];
  let total = 0;
  for (let i = messages.length - 1; i >= 0 && out.length < MAX_MESSAGES; i--) {
    total += messages[i].text.length;
    if (total > MAX_TOTAL_CHARS && out.length) break;
    out.unshift(messages[i]);
  }
  return out;
}

type Row = {
  id: string;
  variant: string;
  title: string;
  messages?: unknown;
  message_count: number;
  project_type?: string | null;
  updated_at: string;
};

function toSummary(r: Row): ConversationSummary {
  return {
    id: r.id,
    variant: r.variant as ChatVariant,
    title: r.title,
    messageCount: r.message_count,
    updatedAt: r.updated_at,
  };
}

function toMessages(raw: unknown): ChatMessage[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((m): m is ChatMessage => {
      const x = m as Partial<ChatMessage> | null;
      return Boolean(x) && (x!.role === "user" || x!.role === "model") && typeof x!.text === "string";
    })
    .map((m) => ({ role: m.role, text: m.text }));
}

export async function listConversations(
  userId: string,
  variant: ChatVariant,
): Promise<{ ok: true; items: ConversationSummary[] } | { ok: false }> {
  if (!serviceReady()) return { ok: false };
  const { data, error } = await createServiceClient()
    .from(TABLE)
    .select("id, variant, title, message_count, updated_at")
    .eq("user_id", userId)
    .eq("variant", variant)
    .order("updated_at", { ascending: false })
    .limit(MAX_CONVERSATIONS);
  if (error || !data) {
    noteError(error);
    return { ok: false };
  }
  return { ok: true, items: (data as Row[]).map(toSummary) };
}

export async function getConversation(userId: string, id: string): Promise<Conversation | null> {
  if (!serviceReady()) return null;
  const { data, error } = await createServiceClient()
    .from(TABLE)
    .select("id, variant, title, messages, message_count, project_type, updated_at")
    .eq("user_id", userId)
    .eq("id", id)
    .maybeSingle();
  if (error || !data) {
    noteError(error);
    return null;
  }
  const row = data as Row;
  return { ...toSummary(row), messages: toMessages(row.messages), projectType: row.project_type ?? null };
}

/** Creates or replaces a conversation. Returns its summary, or null when storage is unavailable. */
export async function saveConversation(
  userId: string,
  input: { id?: string | null; variant: ChatVariant; title?: string | null; messages: ChatMessage[]; projectType?: string | null },
): Promise<ConversationSummary | null> {
  if (!serviceReady()) return null;
  const db = createServiceClient();
  const messages = clampMessages(input.messages);
  const fields = {
    messages,
    message_count: messages.length,
    project_type: input.projectType ?? null,
    updated_at: new Date().toISOString(),
  };

  if (input.id) {
    const patch: Record<string, unknown> = { ...fields };
    if (input.title) patch.title = input.title;
    const { data, error } = await db
      .from(TABLE)
      .update(patch)
      .eq("user_id", userId)
      .eq("id", input.id)
      .select("id, variant, title, message_count, updated_at")
      .maybeSingle();
    if (error) {
      noteError(error);
      return null;
    }
    if (data) return toSummary(data as Row);
  }

  const { count } = await db.from(TABLE).select("id", { count: "exact", head: true }).eq("user_id", userId);
  if ((count ?? 0) >= MAX_CONVERSATIONS) {
    const { data: oldest } = await db
      .from(TABLE)
      .select("id")
      .eq("user_id", userId)
      .order("updated_at", { ascending: true })
      .limit(1);
    if (oldest?.[0]) await db.from(TABLE).delete().eq("user_id", userId).eq("id", oldest[0].id);
  }

  const { data, error } = await db
    .from(TABLE)
    .insert({
      ...(input.id ? { id: input.id } : {}),
      user_id: userId,
      variant: input.variant,
      title: input.title || deriveTitle(messages),
      ...fields,
    })
    .select("id, variant, title, message_count, updated_at")
    .single();
  if (error || !data) {
    noteError(error);
    return null;
  }
  return toSummary(data as Row);
}

export async function renameConversation(userId: string, id: string, title: string): Promise<boolean> {
  if (!serviceReady()) return false;
  const { error } = await createServiceClient()
    .from(TABLE)
    .update({ title })
    .eq("user_id", userId)
    .eq("id", id);
  noteError(error);
  return !error;
}

export async function deleteConversation(userId: string, id: string): Promise<boolean> {
  if (!serviceReady()) return false;
  const { error } = await createServiceClient().from(TABLE).delete().eq("user_id", userId).eq("id", id);
  noteError(error);
  return !error;
}

/**
 * Fits a conversation into the model's budget without losing the brief:
 * the first user message always stays, then as many recent turns as fit.
 */
export function fitHistory(messages: ChatMessage[], budget: number): { messages: ChatMessage[]; dropped: number } {
  if (!messages.length) return { messages, dropped: 0 };
  const total = messages.reduce((n, m) => n + m.text.length, 0);
  if (total <= budget) return { messages, dropped: 0 };

  const firstIdx = messages.findIndex((m) => m.role === "user");
  const brief = firstIdx >= 0 ? messages[firstIdx] : null;
  let used = brief ? Math.min(brief.text.length, Math.floor(budget / 3)) : 0;

  const tail: ChatMessage[] = [];
  for (let i = messages.length - 1; i > firstIdx; i--) {
    const len = messages[i].text.length;
    if (used + len > budget && tail.length) break;
    used += len;
    tail.unshift(messages[i]);
  }
  while (tail.length && tail[0].role !== "user") tail.shift();

  const kept: ChatMessage[] = [];
  if (brief) {
    const text = brief.text.length > budget / 3 ? `${brief.text.slice(0, Math.floor(budget / 3))}…` : brief.text;
    kept.push({ role: "user", text });
    // Gemini needs alternating turns; bridge the gap left by the dropped middle.
    if (tail.length && tail[0].role === "user") {
      kept.push({ role: "model", text: "(חלק מהשיחה באמצע קוצר כדי לחסוך מקום. ממשיכים מאותה נקודה.)" });
    }
  }
  const out = [...kept, ...tail];
  return { messages: out, dropped: messages.length - out.length };
}
