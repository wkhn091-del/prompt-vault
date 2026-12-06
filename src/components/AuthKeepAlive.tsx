"use client";

import { useEffect } from "react";
import { startAuthKeepAlive } from "@/lib/auth-keepalive";
import { createBrowserClient, hasSupabaseEnv } from "@/lib/supabase";

/** Mount once in the root layout — refreshes auth before JWT dies in idle tabs. */
export function AuthKeepAlive() {
  useEffect(() => {
    if (!hasSupabaseEnv()) return;
    return startAuthKeepAlive(() => createBrowserClient());
  }, []);

  return null;
}
