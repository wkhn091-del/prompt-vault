import "server-only";
import { createServiceClient, hasSupabaseEnv } from "@/lib/supabase";

/** Per-instance fallback when the usage table is not there yet. */
const memory = new Map<string, number>();

function today(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(new Date());
}

function memKey(userId: string) {
  return `${userId}:${today()}`;
}

export async function tasteUsed(userId: string): Promise<number> {
  if (hasSupabaseEnv() && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      const { data, error } = await createServiceClient()
        .from("omek_ai_usage")
        .select("count")
        .eq("user_id", userId)
        .eq("day", today())
        .maybeSingle();
      if (!error) return Number(data?.count ?? 0);
    } catch {
      /* fall through */
    }
  }
  return memory.get(memKey(userId)) ?? 0;
}

/** Takes one taste question. Atomic in Postgres; in-memory fallback otherwise. */
export async function takeTaste(userId: string, limit: number): Promise<{ allowed: boolean; used: number }> {
  if (limit <= 0) return { allowed: false, used: 0 };
  if (hasSupabaseEnv() && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      const { data, error } = await createServiceClient().rpc("omek_ai_take", {
        p_user_id: userId,
        p_limit: limit,
      });
      const row = Array.isArray(data) ? data[0] : data;
      if (!error && row) return { allowed: Boolean(row.allowed), used: Number(row.used ?? 0) };
    } catch {
      /* fall through */
    }
  }
  const k = memKey(userId);
  const used = memory.get(k) ?? 0;
  if (used >= limit) return { allowed: false, used };
  memory.set(k, used + 1);
  return { allowed: true, used: used + 1 };
}

/** Gives the question back when every model failed. */
export async function refundTaste(userId: string): Promise<void> {
  if (hasSupabaseEnv() && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      const { error } = await createServiceClient().rpc("omek_ai_refund", { p_user_id: userId });
      if (!error) return;
    } catch {
      /* fall through */
    }
  }
  const k = memKey(userId);
  memory.set(k, Math.max(0, (memory.get(k) ?? 1) - 1));
}
