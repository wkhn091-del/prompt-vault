"use client";

import { useState } from "react";
import { Eye } from "lucide-react";
import { authFetch } from "@/lib/auth-fetch";
import { TIER_LABELS } from "@/lib/omek/taxonomy";
import type { AccessTier } from "@/lib/omek/types";
import { resetOsViewerCache, useOsViewer } from "./useOsViewer";

const OPTIONS: AccessTier[] = ["free", "course", "pro", "admin"];

/**
 * Admin-only "view as" pill: preview the whole site as free / course / pro,
 * or back to admin. The server honours it only for a real admin.
 */
export function AdminTierSwitch() {
  const viewer = useOsViewer();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!viewer.ready || !viewer.realAdmin) return null;

  async function pick(tier: AccessTier) {
    setBusy(true);
    try {
      const res = await authFetch("/api/os/preview", { method: "POST", body: JSON.stringify({ tier }) });
      if (res.ok) {
        resetOsViewerCache();
        window.location.reload();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      dir="rtl"
      className="fixed bottom-[calc(5.75rem+env(safe-area-inset-bottom))] left-3 z-[95] lg:bottom-5 lg:left-5"
    >
      {open && (
        <div className="mb-2 flex flex-col gap-1 rounded-2xl border border-white/[0.14] bg-[#111214]/95 p-1.5 shadow-[0_18px_50px_-12px_rgba(0,0,0,0.9)] backdrop-blur-xl">
          {OPTIONS.map((t) => {
            const on = viewer.tier === t;
            return (
              <button
                key={t}
                type="button"
                disabled={busy}
                onClick={() => void pick(t)}
                aria-pressed={on}
                className={`flex h-9 min-w-[7.5rem] items-center justify-between gap-3 rounded-xl px-3 text-[12px] font-bold transition disabled:opacity-50 [font-family:var(--font-heebo),sans-serif] ${
                  on ? "bg-white text-black" : "text-white/70 hover:bg-white/[0.07] hover:text-white"
                }`}
              >
                {TIER_LABELS[t]}
                <span className={`font-mono text-[9px] uppercase ${on ? "text-black/50" : "text-white/30"}`}>{t}</span>
              </button>
            );
          })}
        </div>
      )}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-[12px] font-bold shadow-[0_10px_30px_-10px_rgba(0,0,0,0.9)] backdrop-blur-xl transition [font-family:var(--font-heebo),sans-serif] ${
          viewer.previewing
            ? "border-[#ffb35c]/60 bg-[#ff7a45]/20 text-[#ffd2a8]"
            : "border-white/[0.16] bg-black/80 text-white/75 hover:text-white"
        }`}
      >
        <Eye className="size-3.5" />
        תצוגה: {TIER_LABELS[viewer.tier]}
      </button>
    </div>
  );
}
