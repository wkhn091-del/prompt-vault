"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { PremiumHandoff } from "@/components/PremiumHandoff";
import { ACADEMY_URL, academyResumePath } from "@/lib/academy-url";
import { createBrowserClient, hasSupabaseEnv } from "@/lib/supabase";

/**
 * SSO bridge: if Vault already has a Supabase session, pass tokens to Academy
 * (different domain) so the user does not sign in again.
 *
 * Cross-origin navigation always leaves the installed PWA for the system
 * browser — do NOT also window.open (that doubles: app stuck + browser tab).
 */
function GoAcademyInner() {
  const searchParams = useSearchParams();
  const [status, setStatus] = useState("פותחים את האקדמיה…");
  const [handoffUrl, setHandoffUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let stuckTimer = 0;

    async function run() {
      const resume = academyResumePath(searchParams.get("next"));
      const handoffPath =
        resume === "/"
          ? `${ACADEMY_URL}/auth/handoff`
          : `${ACADEMY_URL}/auth/handoff?next=${encodeURIComponent(resume)}`;

      if (!hasSupabaseEnv()) {
        window.location.replace(
          resume === "/" ? ACADEMY_URL : `${ACADEMY_URL}${resume}`,
        );
        return;
      }

      try {
        const supabase = createBrowserClient();
        const { data } = await supabase.auth.getSession();
        const session = data.session;

        if (!session?.access_token || !session.refresh_token) {
          const loginNext = `/go/academy${
            resume === "/" ? "" : `?next=${encodeURIComponent(resume)}`
          }`;
          window.location.replace(
            `/login?next=${encodeURIComponent(loginNext)}`,
          );
          return;
        }

        // Mint an independent session token for SiteForge so Vault & SiteForge
        // never share the same refresh_token (which caused rotation disconnects).
        // Hard 2s cap so handoff never stalls on cold starts.
        let hash = "";
        try {
          const ctrl = new AbortController();
          const timer = window.setTimeout(() => ctrl.abort(), 2000);
          const ssoRes = await fetch("/api/auth/academy-sso", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${session.access_token}`,
            },
            credentials: "same-origin",
            signal: ctrl.signal,
          });
          window.clearTimeout(timer);
          if (ssoRes.ok) {
            const body = (await ssoRes.json()) as { token_hash?: string };
            if (body.token_hash) {
              hash = new URLSearchParams({
                token_hash: body.token_hash,
                type: "magiclink",
              }).toString();
            }
          }
        } catch {
          /* fallback below */
        }

        if (!hash) {
          hash = new URLSearchParams({
            access_token: session.access_token,
            refresh_token: session.refresh_token,
            type: "sso",
          }).toString();
        }
        const target = `${handoffPath}#${hash}`;

        if (!cancelled) {
          setHandoffUrl(target);
          setStatus("מעבירים את החשבון לאקדמיה…");
        }

        // Single navigation — PWA will hand off to the system browser once.
        window.location.assign(target);

        stuckTimer = window.setTimeout(() => {
          if (cancelled) return;
          setStatus("המעבר נתקע — לחצו כדי לפתוח את האקדמיה");
        }, 2500);
      } catch {
        window.location.replace(
          resume === "/" ? ACADEMY_URL : `${ACADEMY_URL}${resume}`,
        );
      }
    }

    void run();
    return () => {
      cancelled = true;
      if (stuckTimer) window.clearTimeout(stuckTimer);
    };
  }, [searchParams]);

  return (
    <div className="relative">
      <PremiumHandoff
        status={status}
        subtitle="חיבור מאובטח · Prompt Vault → SiteForge"
      />
      {handoffUrl ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-10 z-20 flex justify-center px-6">
          <a
            href={handoffUrl}
            className="pointer-events-auto inline-flex items-center justify-center rounded-full bg-gradient-to-b from-[#f0d9a8] to-[#d4af7a] px-6 py-3 text-[13px] font-semibold text-[#1a140c] shadow-[0_12px_32px_-14px_rgba(212,175,122,0.9)]"
          >
            המשך לאקדמיה
          </a>
        </div>
      ) : null}
    </div>
  );
}

export default function GoAcademyPage() {
  return (
    <Suspense
      fallback={
        <PremiumHandoff
          status="פותחים את האקדמיה…"
          subtitle="חיבור מאובטח · Prompt Vault → SiteForge"
        />
      }
    >
      <GoAcademyInner />
    </Suspense>
  );
}
