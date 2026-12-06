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
        const res = await authFetch("/api/me");
        if (!res.ok) {
          if (!cancelled) {
            setIsAdmin(false);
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
          setIsAdmin(false);
          setReady(true);
        }
      }
    }

    async function run() {
      await refresh();
      try {
        const supabase = createBrowserClient();
        const { data: sub } = supabase.auth.onAuthStateChange(() => {
          void refresh();
        });
        unsub = () => sub.subscription.unsubscribe();
      } catch {
        /* ignore */
      }
    }

    void run();
    return () => {
      cancelled = true;
      unsub?.();
    };
  }, []);

  return { isAdmin, ready, email };
}
