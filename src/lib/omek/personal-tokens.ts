import "server-only";
import { createHash, randomBytes } from "crypto";
import { createServiceClient, hasSupabaseEnv } from "@/lib/supabase";

/**
 * Personal MCP tokens (Pro). Only a SHA-256 hash is stored; the raw token is
 * shown to the user once. Format: pvt_<40 hex>.
 */
export const PERSONAL_TOKEN_PREFIX = "pvt_";

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function isPersonalToken(token: string): boolean {
  return token.startsWith(PERSONAL_TOKEN_PREFIX) && token.length >= 44;
}

function ready(): boolean {
  return hasSupabaseEnv() && Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export async function mintPersonalToken(userId: string, label: string): Promise<{ token: string; id: string } | null> {
  if (!ready()) return null;
  const token = `${PERSONAL_TOKEN_PREFIX}${randomBytes(20).toString("hex")}`;
  const db = createServiceClient();
  const { data, error } = await db
    .from("mcp_personal_tokens")
    .insert({ user_id: userId, token_hash: hashToken(token), label: label.slice(0, 60) || "Cursor" })
    .select("id")
    .single();
  if (error || !data) return null;
  return { token, id: String(data.id) };
}

export async function listPersonalTokens(userId: string) {
  if (!ready()) return [];
  const db = createServiceClient();
  const { data } = await db
    .from("mcp_personal_tokens")
    .select("id, label, created_at, last_used_at")
    .eq("user_id", userId)
    .is("revoked_at", null)
    .order("created_at", { ascending: false });
  return data ?? [];
}

export async function revokePersonalToken(userId: string, id: string): Promise<boolean> {
  if (!ready()) return false;
  const db = createServiceClient();
  const { error } = await db
    .from("mcp_personal_tokens")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", userId);
  return !error;
}

/** Returns the owner's user id for a live personal token, else null. */
export async function verifyPersonalToken(token: string): Promise<string | null> {
  if (!ready() || !isPersonalToken(token)) return null;
  try {
    const db = createServiceClient();
    const { data } = await db
      .from("mcp_personal_tokens")
      .select("id, user_id")
      .eq("token_hash", hashToken(token))
      .is("revoked_at", null)
      .maybeSingle();
    if (!data) return null;
    void db.from("mcp_personal_tokens").update({ last_used_at: new Date().toISOString() }).eq("id", data.id);
    return String(data.user_id);
  } catch {
    return null;
  }
}
