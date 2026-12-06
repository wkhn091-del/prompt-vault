"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useAuth } from "./AuthProvider";
import { vaultLoginUrl } from "../../lib/vault-url";
import { PremiumHandoff } from "../PremiumHandoff";

function isHandoffPath(): boolean {
  if (typeof window === "undefined") return false;
  const p = window.location.pathname;
  return p === "/auth/handoff" || p.startsWith("/auth/handoff/");
}

/**
 * Client backup for middleware: if session cookie is missing/stale,
 * bounce to Prompt Vault login (never show academy logged-out).
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { ready, email } = useAuth();
  const [handoff, setHandoff] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setHandoff(isHandoffPath());
  }, []);

  useEffect(() => {
    if (!mounted || !ready || handoff) return;
    if (email) return;
    window.location.replace(
      vaultLoginUrl(
        typeof window !== "undefined" ? window.location.href : undefined,
      ),
    );
  }, [mounted, ready, email, handoff]);

  if (!mounted || handoff) return <>{children}</>;

  if (!ready || !email) {
    return (
      <PremiumHandoff
        status="בודקים התחברות…"
        subtitle="חובה להתחבר ב־Prompt Vault לפני האקדמיה"
      />
    );
  }

  return <>{children}</>;
}
