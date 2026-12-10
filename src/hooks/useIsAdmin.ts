"use client";

import { useEffect, useState } from "react";
import { authFetch } from "@/lib/auth-fetch";
import { createBrowserClient, hasSupabaseEnv } from "@/lib/supabase";

/**
 * Admin UI flag from server `/api/me` — never compares against an email list
 * in the browser bundle.
 */
export function useIsAdmin(): {
  isAdmin: boolean;
  ready: boolean;
  email: string | null;
} {
  const [email, setEmail] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let unsub: (() => void) | undefined;

    async function refresh() {
      if (!hasSupabaseEnv()) {
        if (!cancelled) {
          setEmail(null);
          setIsAdmin(false);
          setReady(true);
        }
        return;
      }
      try {
        const supabase = createBrowserClient();
        const {
          data: { session },
        } = await supabase.auth.getSession();
        const role = session?.user?.app_metadata?.role;
        if (
          !cancelled &&
          (role === "admin" || role === "academy_admin")
        ) {
          setEmail(session?.user?.email ?? null);
          setIsAdmin(true);
          setReady(true);
        }
      } catch {
        /* ignore */
      }
      try {
        const res = await authFetch("/api/me");
        if (!res.ok) {
          if (!cancelled) {
            setReady(true);
          }
          return;
        }
        const body = (await res.json()) as {
          email?: string | null;
          isAdmin?: boolean;
        };
        if (!cancelled) {
          setEmail(body.email ?? null);
          setIsAdmin(Boolean(body.isAdmin));
          setReady(true);
        }
      } catch {
        if (!cancelled) {
          setReady(true);
        }
      }
    }

    async function run() {
      try {
        const supabase = createBrowserClient();
        const { data: sub } = supabase.auth.onAuthStateChange(() => {
          void refresh();
        });
        unsub = () => sub.subscription.unsubscribe();
      } catch {
        /* ignore */
      }
      await refresh();
    }

    void run();
    return () => {
      cancelled = true;
      unsub?.();
    };
  }, []);

  return { isAdmin, ready, email };
}
