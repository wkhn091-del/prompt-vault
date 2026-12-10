"use client";

import { useEffect, useState } from "react";
import { authFetch } from "@/lib/auth-fetch";
import { createBrowserClient, hasSupabaseEnv } from "@/lib/supabase";

type AdminState = {
  isAdmin: boolean;
  ready: boolean;
  email: string | null;
};

const ADMIN_HINT_KEY = "pv-admin-hint-v1";

function readAdminHint(): AdminState {
  if (typeof window === "undefined") {
    return { isAdmin: false, ready: false, email: null };
  }
  try {
    const raw = localStorage.getItem(ADMIN_HINT_KEY);
    if (!raw) return { isAdmin: false, ready: false, email: null };
    const parsed = JSON.parse(raw) as { isAdmin?: boolean; email?: string | null };
    return {
      isAdmin: Boolean(parsed.isAdmin),
      ready: true,
      email: parsed.email ?? null,
    };
  } catch {
    return { isAdmin: false, ready: false, email: null };
  }
}

let state: AdminState = readAdminHint();
let fetchedAt = 0;
let inflight: Promise<void> | null = null;
let authWired = false;
const listeners = new Set<() => void>();

const CACHE_TTL_MS = 5 * 60 * 1000;

function emit(next: AdminState) {
  if (
    state.isAdmin === next.isAdmin &&
    state.ready === next.ready &&
    state.email === next.email
  ) {
    return;
  }
  state = next;
  if (typeof window !== "undefined" && next.ready) {
    try {
      localStorage.setItem(
        ADMIN_HINT_KEY,
        JSON.stringify({ isAdmin: next.isAdmin, email: next.email }),
      );
    } catch {
      /* ignore */
    }
  }
  for (const fn of listeners) fn();
}

function wireAuthListener() {
  if (authWired || typeof window === "undefined" || !hasSupabaseEnv()) return;
  authWired = true;
  try {
    const supabase = createBrowserClient();
    supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        fetchedAt = 0;
        emit({ email: null, isAdmin: false, ready: true });
        return;
      }
      const role = session?.user?.app_metadata?.role;
      if (role === "admin" || role === "academy_admin") {
        emit({
          email: session?.user?.email ?? state.email,
          isAdmin: true,
          ready: true,
        });
      }
      void refreshAdmin(true);
    });
  } catch {
    /* ignore */
  }
}

async function refreshAdmin(force = false): Promise<void> {
  if (!hasSupabaseEnv()) {
    emit({ email: null, isAdmin: false, ready: true });
    return;
  }
  if (!force && state.ready && Date.now() - fetchedAt < CACHE_TTL_MS) {
    return;
  }
  if (inflight) return inflight;

  inflight = (async () => {
    try {
      const supabase = createBrowserClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const role = session?.user?.app_metadata?.role;
      if (role === "admin" || role === "academy_admin") {
        emit({
          email: session?.user?.email ?? null,
          isAdmin: true,
          ready: true,
        });
      }
    } catch {
      /* ignore */
    }

    try {
      const res = await authFetch("/api/me");
      if (!res.ok) {
        emit({ ...state, ready: true });
        return;
      }
      const body = (await res.json()) as {
        email?: string | null;
        isAdmin?: boolean;
      };
      fetchedAt = Date.now();
      emit({
        email: body.email ?? null,
        isAdmin: Boolean(body.isAdmin),
        ready: true,
      });
    } catch {
      emit({ ...state, ready: true });
    } finally {
      inflight = null;
    }
  })();

  return inflight;
}

/**
 * Shared singleton admin flag from server `/api/me` + local JWT `app_metadata.role`.
 * Safe to call from many cards — performs at most ONE network check per session.
 */
export function useIsAdmin(): AdminState {
  const [snap, setSnap] = useState<AdminState>(state);

  useEffect(() => {
    const onChange = () => setSnap(state);
    listeners.add(onChange);
    // Sync in case state updated between render and effect
    onChange();
    wireAuthListener();
    void refreshAdmin(false);
    return () => {
      listeners.delete(onChange);
    };
  }, []);

  return snap;
}
