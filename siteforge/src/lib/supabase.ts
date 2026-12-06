import {
  createBrowserClient as createSupabaseBrowserClient,
} from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

function publicSupabaseUrl(): string {
  return process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
}

function publicSupabaseAnonKey(): string {
  return process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || "";
}

let browserClient: SupabaseClient | null = null;

/** ~90 days — stay signed in; re-login only after long idle, not mid-class. */
export const AUTH_COOKIE_MAX_AGE = 60 * 60 * 24 * 90;

export function longLivedAuthCookieOptions<
  T extends Record<string, unknown> | undefined,
>(options?: T) {
  return {
    path: "/",
    sameSite: "lax" as const,
    ...(options || {}),
    maxAge: AUTH_COOKIE_MAX_AGE,
  };
}

export function hasSupabaseEnv(): boolean {
  return Boolean(publicSupabaseUrl() && publicSupabaseAnonKey());
}

export function createBrowserClient(): SupabaseClient {
  if (browserClient) return browserClient;
  const url = publicSupabaseUrl();
  const anon = publicSupabaseAnonKey();
  if (!url || !anon) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY.",
    );
  }
  browserClient = createSupabaseBrowserClient(url, anon, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: "pkce",
    },
    cookieOptions: longLivedAuthCookieOptions({
      secure:
        typeof window !== "undefined"
          ? window.location.protocol === "https:"
          : true,
    }),
  });
  return browserClient;
}
