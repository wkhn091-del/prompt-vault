import {
  createBrowserClient as createSupabaseBrowserClient,
} from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { MediaType } from "./types";

export type PromptRow = {
  id: string;
  title: string;
  slug: string;
  category: string;
  prompt_text: string;
  media_url: string | null;
  media_type: MediaType | null;
  preview_html?: string | null;
  backdrop_color?: string | null;
  normalized_hash: string;
  is_premium: boolean;
  price: number | string;
  created_at: string;
};

/** Must use static process.env.NEXT_PUBLIC_* access — Next only inlines those. */
function publicSupabaseUrl(): string {
  return process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
}

function publicSupabaseAnonKey(): string {
  return process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || "";
}

let browserClient: SupabaseClient | null = null;

/** ~90 days — stay signed in; re-login only after long idle, not mid-class. */
export const AUTH_COOKIE_MAX_AGE = 60 * 60 * 24 * 90;

/** Merge long-lived session options onto Supabase auth cookie writes. */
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

/**
 * Cookie-backed browser client (singleton) so PKCE verifier + session
 * survive the Google redirect and middleware can see the user.
 */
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
      // Keep students signed in across tabs / soft navigations.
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

/**
 * Service-role client — call only from Route Handlers / server modules.
 * Do not import this into client components (service key is server env).
 */
export function createServiceClient(): SupabaseClient {
  const prod =
    process.env.NODE_ENV === "production" || process.env.VERCEL === "1";
  const url = publicSupabaseUrl();
  const anonKey = publicSupabaseAnonKey();
  if (!url || !anonKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY.",
    );
  }
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (prod && !serviceKey) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY is required in production");
  }

  return createClient(url, serviceKey || anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export function hasSupabaseEnv(): boolean {
  return Boolean(publicSupabaseUrl() && publicSupabaseAnonKey());
}
