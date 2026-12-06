import type { Session, SupabaseClient } from "@supabase/supabase-js";

let inflight: Promise<Session | null> | null = null;

const REFRESH_SKEW_SEC = 10 * 60;

export async function ensureFreshSession(
  supabase: SupabaseClient,
): Promise<Session | null> {
  if (inflight) return inflight;

  inflight = (async () => {
    try {
      const { data } = await supabase.auth.getSession();
      const current = data.session;
      if (!current) {
        const { data: refreshed } = await supabase.auth.refreshSession();
        return refreshed.session ?? null;
      }

      const expiresAt = current.expires_at ?? 0;
      const now = Math.floor(Date.now() / 1000);
      if (expiresAt - now > REFRESH_SKEW_SEC) return current;

      const { data: refreshed } = await supabase.auth.refreshSession();
      if (refreshed.session) return refreshed.session;
      if (expiresAt > now) return current;
      return null;
    } catch {
      try {
        const { data } = await supabase.auth.getSession();
        return data.session ?? null;
      } catch {
        return null;
      }
    } finally {
      inflight = null;
    }
  })();

  return inflight;
}

export function startAuthKeepAlive(
  getClient: () => SupabaseClient,
): () => void {
  const tick = () => {
    try {
      void ensureFreshSession(getClient());
    } catch {
      /* ignore */
    }
  };

  const onVisible = () => {
    if (document.visibilityState === "visible") tick();
  };

  document.addEventListener("visibilitychange", onVisible);
  window.addEventListener("focus", tick);
  window.addEventListener("pageshow", tick);
  const id = window.setInterval(() => {
    if (document.visibilityState === "visible") tick();
  }, 8 * 60 * 1000);

  tick();

  return () => {
    document.removeEventListener("visibilitychange", onVisible);
    window.removeEventListener("focus", tick);
    window.removeEventListener("pageshow", tick);
    window.clearInterval(id);
  };
}
