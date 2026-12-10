"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { PremiumHandoff } from "../../../components/PremiumHandoff";
import { createBrowserClient, hasSupabaseEnv } from "../../../lib/supabase";
import { safeNextPath } from "../../../lib/safe-next";

const SSO_KEY = "sf-sso-pending-v1";
const SSO_NEXT_KEY = "sf-sso-next-v1";

type Pending =
  | { kind: "otp"; token_hash: string }
  | { kind: "session"; access_token: string; refresh_token: string };

function readPendingFromHash(): Pending | null {
  const hash =
    typeof window !== "undefined" ? window.location.hash.slice(1) : "";
  if (!hash) return null;
  const params = new URLSearchParams(hash);
  const token_hash = params.get("token_hash");
  if (token_hash) return { kind: "otp", token_hash };
  const access_token = params.get("access_token");
  const refresh_token = params.get("refresh_token");
  if (!access_token || !refresh_token) return null;
  return { kind: "session", access_token, refresh_token };
}

function readPendingFromStorage(): Pending | null {
  try {
    const raw = sessionStorage.getItem(SSO_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Pending;
    if (parsed?.kind === "otp" && parsed.token_hash) return parsed;
    if (
      parsed?.kind === "session" &&
      parsed.access_token &&
      parsed.refresh_token
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Receives Vault SSO tokens from the URL hash and establishes a local session.
 * Tokens are mirrored to sessionStorage first so React Strict Mode remount
 * (which clears the hash) does not drop the SSO mid-flight.
 */
function AuthHandoffInner() {
  const searchParams = useSearchParams();
  const [status, setStatus] = useState("מתחברים…");

  useEffect(() => {
    let cancelled = false;

    async function run() {
      const resumeFromQuery = safeNextPath(searchParams.get("next"));
      if (resumeFromQuery && resumeFromQuery !== "/") {
        try {
          sessionStorage.setItem(SSO_NEXT_KEY, resumeFromQuery);
        } catch {
          /* private mode */
        }
      }

      let pending = readPendingFromHash();
      if (pending) {
        try {
          sessionStorage.setItem(SSO_KEY, JSON.stringify(pending));
        } catch {
          /* private mode */
        }
        const keepNext =
          resumeFromQuery && resumeFromQuery !== "/"
            ? `?next=${encodeURIComponent(resumeFromQuery)}`
            : "";
        window.history.replaceState(null, "", `/auth/handoff${keepNext}`);
      } else {
        pending = readPendingFromStorage();
      }

      if (!pending) {
        window.location.replace("/");
        return;
      }

      if (!hasSupabaseEnv()) {
        setStatus("Supabase לא מוגדר באקדמיה");
        return;
      }

      let landOn = "/";
      try {
        landOn = safeNextPath(
          sessionStorage.getItem(SSO_NEXT_KEY) || resumeFromQuery || "/",
        );
      } catch {
        landOn = resumeFromQuery || "/";
      }

      try {
        const supabase = createBrowserClient();
        // Fast path: if SiteForge already has a live session, enter immediately!
        const { data: existing } = await supabase.auth.getSession();
        if (existing.session?.access_token) {
          try {
            sessionStorage.removeItem(SSO_KEY);
            sessionStorage.removeItem(SSO_NEXT_KEY);
          } catch {
            /* ignore */
          }
          window.location.replace(landOn.startsWith("/") ? landOn : "/");
          return;
        }
        const { error } =
          pending.kind === "otp"
            ? await supabase.auth.verifyOtp({
                token_hash: pending.token_hash,
                type: "magiclink",
              })
            : await supabase.auth.setSession({
                access_token: pending.access_token,
                refresh_token: pending.refresh_token,
              });
        if (cancelled) return;
        try {
          sessionStorage.removeItem(SSO_KEY);
          sessionStorage.removeItem(SSO_NEXT_KEY);
        } catch {
          /* ignore */
        }
        if (error) {
          setStatus(error.message);
          window.setTimeout(() => window.location.replace("/"), 1500);
          return;
        }
        setStatus("מחוברים — נכנסים…");
        window.location.replace(landOn.startsWith("/") ? landOn : "/");
      } catch (e) {
        if (cancelled) return;
        setStatus(e instanceof Error ? e.message : "שגיאת התחברות");
        window.setTimeout(() => window.location.replace("/"), 1500);
      }
    }

    void run();
    return () => {
      cancelled = true;
    };
  }, [searchParams]);

  return (
    <PremiumHandoff
      status={status}
      subtitle="חיבור מאובטח · Prompt Vault → SiteForge"
    />
  );
}

export default function AuthHandoffPage() {
  return (
    <Suspense
      fallback={
        <PremiumHandoff
          status="מתחברים…"
          subtitle="חיבור מאובטח · Prompt Vault → SiteForge"
        />
      }
    >
      <AuthHandoffInner />
    </Suspense>
  );
}
