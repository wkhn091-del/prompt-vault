"use client";

import { useEffect, useState } from "react";
import { Crown, KeyRound, X } from "lucide-react";
import { authFetch } from "@/lib/auth-fetch";
import { TIER_LABELS } from "@/lib/omek/taxonomy";
import type { AccessTier } from "@/lib/omek/types";
import { resetOsViewerCache } from "./useOsViewer";

/**
 * Replaces checkout for now: "coming soon" + unlock with an access code.
 * No payment links, no billing — the code goes to /api/os/redeem.
 */
export function UnlockModal({
  open,
  onClose,
  tier = "pro",
}: {
  open: boolean;
  onClose: () => void;
  tier?: AccessTier;
}) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  const label = TIER_LABELS[tier === "free" || tier === "admin" ? "pro" : tier];

  async function redeem() {
    if (code.trim().length < 6) return setMsg({ text: "הקוד קצר מדי", ok: false });
    setBusy(true);
    setMsg(null);
    try {
      const res = await authFetch("/api/os/redeem", { method: "POST", body: JSON.stringify({ code }) });
      const body = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
      if (!res.ok) return setMsg({ text: body.message || body.error || "המימוש נכשל", ok: false });
      setMsg({ text: body.message || "המסלול נפתח", ok: true });
      resetOsViewerCache();
      window.setTimeout(() => window.location.reload(), 900);
    } catch {
      setMsg({ text: "אין חיבור", ok: false });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="os-fade fixed inset-0 z-[100] flex items-end justify-center bg-[#070605]/80 backdrop-blur-md sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`מסלול ${label}`}
      onClick={onClose}
    >
      <div
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
        className="os-panel relative w-full max-w-md overflow-hidden rounded-t-[28px] border-[#ff7a45]/20 p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:rounded-[28px] sm:p-7"
      >
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_55%_at_85%_0%,rgba(255,122,69,0.2),transparent_60%)]" aria-hidden />
        <button
          type="button"
          onClick={onClose}
          className="absolute left-4 top-4 flex size-10 items-center justify-center rounded-full border border-white/[0.12] bg-white/[0.03] text-white/55 transition hover:border-[#ff7a45]/40 hover:text-white"
          aria-label="סגירה"
        >
          <X className="size-4" />
        </button>
        <div className="relative">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#ff7a45] to-[#ffb35c] text-[#1a0e08] shadow-[0_14px_34px_-12px_rgba(255,122,69,0.95)]">
            <Crown className="size-5" />
          </span>
          <p className="mt-5 text-[12px] font-semibold text-[#ff9a6c] [font-family:var(--font-heebo),sans-serif]">
            מסלול {label} · בקרוב
          </p>
          <h2 className="os-title mt-1.5 text-[26px] font-extrabold [font-family:var(--font-heebo),sans-serif]">
            ההרשמה נפתחת בקרוב
          </h2>
          <p className="mt-2 text-[14px] leading-relaxed text-white/60 [font-family:var(--font-heebo),sans-serif]">
            מסלול {label} עוד לא פתוח להרשמה. כבר קיבלת קוד גישה מהסטודיו? אפשר לפתוח איתו את המסלול עכשיו.
          </p>
          <div className="mt-5 flex flex-col gap-2">
            <div className="relative">
              <KeyRound className="pointer-events-none absolute right-4 top-1/2 size-4 -translate-y-1/2 text-[#ff7a45]/60" />
              <input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                onKeyDown={(e) => e.key === "Enter" && void redeem()}
                dir="ltr"
                maxLength={40}
                placeholder="OMEK-XXXX-XXXX"
                className="min-h-[52px] w-full rounded-xl border border-[#ff7a45]/25 bg-black/55 pl-5 pr-11 font-mono text-[16px] tracking-[0.18em] text-[#ffe0a8] outline-none placeholder:text-white/20 focus:border-[#ff7a45]/55 focus:shadow-[0_0_0_3px_rgba(255,122,69,0.12)]"
              />
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => void redeem()}
              className="inline-flex min-h-[50px] items-center justify-center rounded-xl bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] text-[14px] font-extrabold text-[#1a0e08] shadow-[0_14px_32px_-14px_rgba(255,122,69,0.95)] transition hover:brightness-110 disabled:opacity-60 [font-family:var(--font-heebo),sans-serif]"
            >
              {busy ? "בודקים…" : "פתיחה עם קוד גישה"}
            </button>
          </div>
          {msg && (
            <p
              role="status"
              className={`mt-3 text-center text-[13px] font-semibold [font-family:var(--font-heebo),sans-serif] ${msg.ok ? "text-[#ff7a45]" : "text-[#ffb35c]"}`}
            >
              {msg.text}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
