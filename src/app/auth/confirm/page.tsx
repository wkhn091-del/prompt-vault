"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowRight, Loader2, ShieldCheck } from "lucide-react";
import { PremiumHandoff } from "@/components/PremiumHandoff";
import {
  safeNextPath,
  isExternalNext,
  postAuthDestination,
} from "@/lib/safe-next";
import { createBrowserClient, hasSupabaseEnv } from "@/lib/supabase";

type OtpType =
  | "signup"
  | "invite"
  | "magiclink"
  | "recovery"
  | "email_change"
  | "email";

/**
 * Explicit confirm — do NOT auto-verify on mount.
 * Email scanners prefetch the link; consuming the token in useEffect
 * makes the real tap fail with "Email link is invalid or has expired".
 */
function ConfirmInner() {
  const searchParams = useSearchParams();
  const next = useMemo(
    () => safeNextPath(searchParams.get("next")),
    [searchParams],
  );
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [hasPayload, setHasPayload] = useState(false);

  useEffect(() => {
    const hash = window.location.hash.replace(/^#/, "");
    const hashParams = new URLSearchParams(hash);
    const access = hashParams.get("access_token");
    const refresh = hashParams.get("refresh_token");
    const tokenHash = searchParams.get("token_hash");
    const code = searchParams.get("code");
    setHasPayload(Boolean(access && refresh) || Boolean(tokenHash) || Boolean(code));
    setReady(true);
  }, [searchParams]);

  async function verifyOtpTypes(
    supabase: ReturnType<typeof createBrowserClient>,
    tokenHash: string,
    preferred: string | null,
  ) {
    const order: OtpType[] = [];
    const push = (t: OtpType) => {
      if (!order.includes(t)) order.push(t);
    };
    if (preferred) push(preferred as OtpType);
    push("email");
    push("magiclink");
    push("signup");
    push("invite");
    push("recovery");
    push("email_change");

    let lastError: Error | null = null;
    for (const type of order) {
      const { error } = await supabase.auth.verifyOtp({
        type,
        token_hash: tokenHash,
      });
      if (!error) return type;
      lastError = error;
      // Invalid/expired → don't keep trying forever on a burned token
      if (/invalid|expired|otp/i.test(error.message)) {
        // still try remaining types once — type mismatch is common
        continue;
      }
    }
    throw lastError ?? new Error("Could not verify email link.");
  }

  async function onConfirm() {
    setStatus(null);
    if (!hasSupabaseEnv()) {
      window.location.replace(
        `/login?error=${encodeURIComponent("Supabase is not configured.")}`,
      );
      return;
    }

    setBusy(true);
    try {
      const supabase = createBrowserClient();
      const hash = window.location.hash.replace(/^#/, "");
      const hashParams = new URLSearchParams(hash);
      const access_token = hashParams.get("access_token");
      const refresh_token = hashParams.get("refresh_token");
      const typeParam =
        searchParams.get("type") || hashParams.get("type");
      const tokenHash = searchParams.get("token_hash");
      const code = searchParams.get("code");

      let resolvedType = typeParam;

      if (access_token && refresh_token) {
        const { error } = await supabase.auth.setSession({
          access_token,
          refresh_token,
        });
        if (error) throw error;
      } else if (tokenHash) {
        resolvedType = await verifyOtpTypes(supabase, tokenHash, typeParam);
      } else if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (error) {
          if (/code verifier|invalid|expired/i.test(error.message)) {
            throw new Error(
              "This old-style link needs the same browser, or is already used. Request a new magic link (you'll get a code + new link), or use Continue with Google.",
            );
          }
          throw error;
        }
      } else {
        const { data } = await supabase.auth.getSession();
        if (!data.session) {
          throw new Error(
            "This sign-in link has no tokens. Request a new one from the login page.",
          );
        }
      }

      window.history.replaceState(
        null,
        "",
        `/auth/confirm?next=${encodeURIComponent(next)}`,
      );

      if (resolvedType === "recovery") {
        window.location.replace("/login?type=recovery");
        return;
      }

      setStatus("מחוברים — נכנסים…");
      const dest = postAuthDestination(next);
      window.location.replace(
        isExternalNext(dest) || dest.startsWith("/") ? dest : "/",
      );
    } catch (e) {
      const msg =
        e instanceof Error
          ? e.message
          : "Sign-in link failed. Try Google or a new magic link.";
      // Friendlier copy for the classic prefetch burn
      const friendly = /invalid|expired/i.test(msg)
        ? "This email link was already used or expired (email apps often open links automatically). Go back to login and use Continue with Google, or request a fresh magic link and tap Confirm once."
        : msg;
      setStatus(friendly);
      setBusy(false);
    }
  }

  if (!ready) {
    return <PremiumHandoff status="טוענים…" subtitle="Prompt Vault · אימות" />;
  }

  if (!hasPayload) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-[#050504] px-6 text-center text-white">
        <ShieldCheck className="mb-4 size-10 text-[#d4af7a]" />
        <h1 className="text-xl font-semibold">No sign-in link found</h1>
        <p className="mt-2 max-w-sm text-[14px] text-white/55">
          Request a new magic link from the login page, or continue with Google.
        </p>
        <a
          href="/login"
          className="mt-6 inline-flex h-12 items-center gap-2 rounded-[10px] bg-gradient-to-b from-[#f0d9a8] to-[#d4af7a] px-6 text-[13px] font-semibold text-[#1a140c]"
        >
          Back to login
          <ArrowRight className="size-3.5" />
        </a>
      </div>
    );
  }

  if (status && !busy && /מחוברים/.test(status)) {
    return <PremiumHandoff status={status} subtitle="Prompt Vault · אימות" />;
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[#050504] px-6 text-center text-white">
      <div
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          background:
            "radial-gradient(60% 40% at 50% 30%, rgba(212,175,122,0.16), transparent 70%)",
        }}
        aria-hidden
      />
      <ShieldCheck className="relative mb-4 size-10 text-[#d4af7a]" />
      <h1 className="relative text-2xl font-semibold tracking-tight">
        Confirm sign-in
      </h1>
      <p className="relative mt-2 max-w-sm text-[14px] leading-relaxed text-white/55">
        Tap once to finish. Email apps sometimes open links in the background —
        waiting for your tap keeps the link valid.
      </p>

      {status && (
        <p className="relative mt-4 max-w-md rounded-xl border border-amber-400/25 bg-amber-400/10 px-4 py-3 text-[12px] leading-relaxed text-amber-100/95">
          {status}
        </p>
      )}

      <button
        type="button"
        disabled={busy}
        onClick={() => void onConfirm()}
        className="relative mt-8 inline-flex h-12 min-w-[220px] items-center justify-center gap-2 rounded-[10px] bg-gradient-to-b from-[#f0d9a8] to-[#d4af7a] px-6 text-[13px] font-semibold text-[#1a140c] shadow-[0_12px_32px_-14px_rgba(212,175,122,0.9)] disabled:opacity-60"
      >
        {busy ? (
          <>
            <Loader2 className="size-4 animate-spin" />
            Confirming…
          </>
        ) : (
          <>
            Confirm & continue
            <ArrowRight className="size-3.5" />
          </>
        )}
      </button>

      <a
        href={`/login?next=${encodeURIComponent(next)}`}
        className="relative mt-5 text-[12px] text-white/40 underline-offset-2 hover:text-white/70 hover:underline"
      >
        Back to login
      </a>
    </div>
  );
}

export default function AuthConfirmPage() {
  return (
    <Suspense
      fallback={
        <PremiumHandoff status="טוענים אימות…" subtitle="Prompt Vault" />
      }
    >
      <ConfirmInner />
    </Suspense>
  );
}
