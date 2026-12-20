import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient, type User } from "@supabase/supabase-js";
import { userIsAdmin } from "./admin";

/**
 * Omek OS plan for the signed-in student — read with the student's own
 * session (RLS "Read own tier" on public.user_tiers). No service key needed.
 */
export type OmekTier = "free" | "course" | "pro" | "admin";

function cookieList(req: Request) {
  return (req.headers.get("cookie") || "")
    .split(";")
    .map((c) => c.trim())
    .filter(Boolean)
    .map((c) => {
      const i = c.indexOf("=");
      return { name: decodeURIComponent(c.slice(0, i)), value: decodeURIComponent(c.slice(i + 1)) };
    });
}

export async function readOmekTier(req: Request): Promise<{ user: User | null; tier: OmekTier; expiresAt: string | null }> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || "";
  if (!url || !anon) return { user: null, tier: "free", expiresAt: null };

  const header = req.headers.get("authorization") || "";
  const token = header.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
  const client = token
    ? createClient(url, anon, {
        auth: { persistSession: false, autoRefreshToken: false },
        global: { headers: { Authorization: `Bearer ${token}` } },
      })
    : createServerClient(url, anon, {
        cookies: { getAll: () => cookieList(req), setAll() {} },
      });

  const { data: auth } = token ? await client.auth.getUser(token) : await client.auth.getUser();
  const user = auth.user ?? null;
  if (!user) return { user: null, tier: "free", expiresAt: null };
  if (userIsAdmin(user)) return { user, tier: "admin", expiresAt: null };

  const { data } = await client.from("user_tiers").select("tier, expires_at").eq("user_id", user.id).maybeSingle();
  const tier = (data?.tier as OmekTier | undefined) ?? "free";
  const expired = data?.expires_at ? new Date(data.expires_at).getTime() < Date.now() : false;
  return {
    user,
    tier: expired || !["free", "course", "pro", "admin"].includes(tier) ? "free" : tier,
    expiresAt: data?.expires_at ?? null,
  };
}
