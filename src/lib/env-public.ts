/**
 * Browser-safe env helpers. Only NEXT_PUBLIC_* — never secrets.
 */

export function publicSupabaseUrl(): string {
  return process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
}

export function publicSupabaseAnonKey(): string {
  return process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || "";
}

export function publicAppUrl(): string {
  return process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || "";
}

export function publicAcademyUrl(): string {
  return (
    process.env.NEXT_PUBLIC_ACADEMY_URL?.replace(/\/$/, "") ||
    "https://siteforge-mu-five.vercel.app"
  );
}

export function publicTurnstileSiteKey(): string {
  return process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || "";
}

export function hasPublicSupabaseEnv(): boolean {
  return Boolean(publicSupabaseUrl() && publicSupabaseAnonKey());
}
