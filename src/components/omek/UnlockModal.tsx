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
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`מסלול ${label}`}
      onClick={onClose}
    >
      <div
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md overflow-hidden rounded-t-[26px] border border-[#d4af7a]/30 bg-[linear-gradient(160deg,#17110a,#0a0807_65%)] p-6 shadow-[0_-20px_80px_rgba(0,0,0,0.7)] sm:rounded-[26px]"
      >
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_55%_at_85%_0%,rgba(240,193,75,0.16),transparent_60%)]" aria-hidden />
        <button
          type="button"
          onClick={onClose}
          className="absolute left-4 top-4 flex size-9 items-center justify-center rounded-full border border-white/[0.12] text-white/55 hover:text-white"
          aria-label="סגירה"
        >
          <X className="size-4" />
        </button>
        <div className="relative">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-gradient-to-b from-[#f0d9a8] to-[#d4af7a] text-[#1a140c] shadow-[0_12px_32px_-14px_rgba(212,175,122,0.9)]">
            <Crown className="size-5" />
          </span>
          <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.22em] text-[#d4af7a]/70 [direction:ltr] [text-align:right]">
            {label} · coming soon
          </p>
          <h2 className="mt-1 text-[24px] font-extrabold text-[#f0d9a8] [font-family:var(--font-heebo),sans-serif]">
            ההרשמה נפתחת בקרוב
          </h2>
          <p className="mt-2 text-[14px] leading-relaxed text-white/60 [font-family:var(--font-heebo),sans-serif]">
            מסלול {label} עוד לא פתוח להרשמה. כבר קיבלת קוד גישה מהסטודיו? אפשר לפתוח איתו את המסלול עכשיו.
          </p>
          <div className="mt-5 flex flex-col gap-2">
            <div className="relative">
              <KeyRound className="pointer-events-none absolute right-4 top-1/2 size-4 -translate-y-1/2 text-[#d4af7a]/60" />
              <input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                onKeyDown={(e) => e.key === "Enter" && void redeem()}
                dir="ltr"
                maxLength={40}
                placeholder="OMEK-XXXX-XXXX"
                className="min-h-[50px] w-full rounded-full border border-[#d4af7a]/25 bg-black/50 pl-5 pr-11 font-mono text-[15px] tracking-wider text-[#f0d9a8] outline-none placeholder:text-white/20 focus:border-[#d4af7a]/55"
              />
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => void redeem()}
              className="inline-flex min-h-[48px] items-center justify-center rounded-full bg-gradient-to-b from-[#f0d9a8] to-[#d4af7a] text-[14px] font-extrabold text-[#1a140c] disabled:opacity-60 [font-family:var(--font-heebo),sans-serif]"
            >
              {busy ? "בודקים…" : "פתיחה עם קוד גישה"}
            </button>
          </div>
          {msg && (
            <p
              role="status"
              className={`mt-3 text-center text-[13px] font-semibold [font-family:var(--font-heebo),sans-serif] ${msg.ok ? "text-[#c8f542]" : "text-[#ffb35c]"}`}
            >
              {msg.text}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
