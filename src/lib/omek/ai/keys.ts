import "server-only";
import { createServiceClient, hasSupabaseEnv } from "@/lib/supabase";
import { canEncrypt, decryptSecret, encryptSecret, fingerprint } from "./crypto";

function ready(): boolean {
  return hasSupabaseEnv() && Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY) && canEncrypt();
}

export function keyStorageReady(): boolean {
  return ready();
}

export type KeyStatus = { hasKey: boolean; addedAt: string | null; models: string[]; last4: string };

export async function getKeyStatus(userId: string): Promise<KeyStatus> {
  if (!ready()) return { hasKey: false, addedAt: null, models: [], last4: "" };
  try {
    const { data } = await createServiceClient()
      .from("omek_ai_keys")
      .select("created_at, models, last4")
      .eq("user_id", userId)
      .maybeSingle();
    if (!data) return { hasKey: false, addedAt: null, models: [], last4: "" };
    return { hasKey: true, addedAt: String(data.created_at), models: (data.models as string[]) ?? [], last4: String(data.last4 ?? "") };
  } catch {
    return { hasKey: false, addedAt: null, models: [], last4: "" };
  }
}

/** Server-only: the decrypted key, used for one request and never returned to the browser. */
export async function getUserKey(userId: string): Promise<{ key: string; models: string[] } | null> {
  if (!ready()) return null;
  try {
    const { data } = await createServiceClient()
      .from("omek_ai_keys")
      .select("ciphertext, models")
      .eq("user_id", userId)
      .maybeSingle();
    if (!data) return null;
    const key = decryptSecret(String(data.ciphertext));
    return key ? { key, models: (data.models as string[]) ?? [] } : null;
  } catch {
    return null;
  }
}

export async function saveUserKey(userId: string, key: string, models: string[]): Promise<boolean> {
  if (!ready()) return false;
  try {
    const now = new Date().toISOString();
    const { error } = await createServiceClient()
      .from("omek_ai_keys")
      .upsert(
        {
          user_id: userId,
          provider: "gemini",
          ciphertext: encryptSecret(key),
          fingerprint: fingerprint(key),
          last4: key.slice(-4),
          models: models.slice(0, 200),
          created_at: now,
          updated_at: now,
        },
        { onConflict: "user_id" },
      );
    return !error;
  } catch {
    return false;
  }
}

/** Providers stored in omek_ai_provider_keys (Gemini keeps its own table). */
export type ExtraProvider = "openrouter" | "anthropic" | "openai" | "xai";
export const EXTRA_PROVIDERS: ExtraProvider[] = ["openrouter", "anthropic", "openai", "xai"];

/** Which extra providers this user connected, in one query. */
export async function getProviderStatuses(userId: string): Promise<Record<ExtraProvider, { hasKey: boolean; last4: string }>> {
  const out = Object.fromEntries(EXTRA_PROVIDERS.map((p) => [p, { hasKey: false, last4: "" }])) as Record<
    ExtraProvider,
    { hasKey: boolean; last4: string }
  >;
  if (!ready()) return out;
  try {
    const { data } = await createServiceClient().from("omek_ai_provider_keys").select("provider, last4").eq("user_id", userId);
    for (const row of data ?? []) {
      const p = row.provider as ExtraProvider;
      if (p in out) out[p] = { hasKey: true, last4: String(row.last4 ?? "") };
    }
  } catch {
    /* treated as not connected */
  }
  return out;
}

export async function getProviderKeyStatus(
  userId: string,
  provider: ExtraProvider,
): Promise<{ hasKey: boolean; last4: string }> {
  if (!ready()) return { hasKey: false, last4: "" };
  try {
    const { data } = await createServiceClient()
      .from("omek_ai_provider_keys")
      .select("last4")
      .eq("user_id", userId)
      .eq("provider", provider)
      .maybeSingle();
    return data ? { hasKey: true, last4: String(data.last4 ?? "") } : { hasKey: false, last4: "" };
  } catch {
    return { hasKey: false, last4: "" };
  }
}

/** Server-only: decrypted provider key for one request. */
export async function getProviderKey(userId: string, provider: ExtraProvider): Promise<string | null> {
  if (!ready()) return null;
  try {
    const { data } = await createServiceClient()
      .from("omek_ai_provider_keys")
      .select("ciphertext")
      .eq("user_id", userId)
      .eq("provider", provider)
      .maybeSingle();
    return data ? decryptSecret(String(data.ciphertext)) : null;
  } catch {
    return null;
  }
}

export async function saveProviderKey(userId: string, provider: ExtraProvider, key: string): Promise<boolean> {
  if (!ready()) return false;
  try {
    const now = new Date().toISOString();
    const { error } = await createServiceClient()
      .from("omek_ai_provider_keys")
      .upsert(
        {
          user_id: userId,
          provider,
          ciphertext: encryptSecret(key),
          fingerprint: fingerprint(key),
          last4: key.slice(-4),
          created_at: now,
          updated_at: now,
        },
        { onConflict: "user_id,provider" },
      );
    return !error;
  } catch {
    return false;
  }
}

export async function deleteProviderKey(userId: string, provider: ExtraProvider): Promise<boolean> {
  if (!ready()) return false;
  try {
    const { error } = await createServiceClient()
      .from("omek_ai_provider_keys")
      .delete()
      .eq("user_id", userId)
      .eq("provider", provider);
    return !error;
  } catch {
    return false;
  }
}

export async function deleteUserKey(userId: string): Promise<boolean> {
  if (!ready()) return false;
  try {
    const { error } = await createServiceClient().from("omek_ai_keys").delete().eq("user_id", userId);
    return !error;
  } catch {
    return false;
  }
}
