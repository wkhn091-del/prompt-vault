import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient, type User } from "@supabase/supabase-js";

/** Current Supabase user from Bearer token or SSR cookies (same as /api/me). */
export async function getOsRequestUser(req: Request): Promise<User | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || "";
  if (!url || !anon) return null;

  const header = req.headers.get("authorization") || "";
  const token = header.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
  if (token) {
    const client = createClient(url, anon, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data } = await client.auth.getUser(token);
    if (data.user) return data.user;
  }

  const cookieHeader = req.headers.get("cookie") || "";
  const cookies = cookieHeader
    .split(";")
    .map((c) => c.trim())
    .filter(Boolean)
    .map((c) => {
      const i = c.indexOf("=");
      return {
        name: decodeURIComponent(c.slice(0, i)),
        value: decodeURIComponent(c.slice(i + 1)),
      };
    });

  const supabase = createServerClient(url, anon, {
    cookies: {
      getAll() {
        return cookies;
      },
      setAll() {},
    },
  });
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
}

export const NO_STORE = { "Cache-Control": "no-store" } as const;
