"use client";

import { ensureFreshSession } from "@/lib/auth-keepalive";
import { createBrowserClient, hasSupabaseEnv } from "@/lib/supabase";

/** Attach Bearer access token from the browser Supabase session. */
export async function authHeaders(
  extra?: HeadersInit,
): Promise<Record<string, string>> {
  const base: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (extra) {
    const h = new Headers(extra);
    h.forEach((v, k) => {
      base[k] = v;
    });
  }

  if (!hasSupabaseEnv()) return base;
  try {
    const supabase = createBrowserClient();
    const session = await ensureFreshSession(supabase);
    const token = session?.access_token;
    if (token) base.Authorization = `Bearer ${token}`;
  } catch {
    /* ignore */
  }
  return base;
}

export async function authFetch(input: RequestInfo | URL, init?: RequestInit) {
  const headers = await authHeaders(init?.headers);
  return fetch(input, {
    ...init,
    headers,
    credentials: "same-origin",
  });
}
