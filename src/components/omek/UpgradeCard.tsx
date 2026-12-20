"use client";

import { useState } from "react";
import { Crown, Lock } from "lucide-react";
import { TIER_LABELS } from "@/lib/omek/taxonomy";
import type { AccessTier } from "@/lib/omek/types";
import { UnlockModal } from "./UnlockModal";

const PERKS: Record<Exclude<AccessTier, "free" | "admin">, string[]> = {
  course: [
    "כל מפת הקורס, השיעורים והפורמטים שלו",
    "79 סקריפטי השיטה וחבילות הסקילים הרשמיות",
    "שער \"מוכן למכור\", מבחן ותעודה",
  ],
  pro: [
    "המפעל המלא: משחקים, תלת־ממד, וידאו ורילס",
    "כל ספריית הסקילים והפורמטים המעוצבים",
    "סטודיו הדמואים וחיבור MCP אישי ל־Cursor ו־Claude Code",
  ],
};

/** Luxury upgrade card — what opens on SiteForge for the required tier. */
export function UpgradeCard({
  required,
  compact = false,
  title,
}: {
  required: AccessTier;
  compact?: boolean;
  title?: string;
}) {
  const tier = required === "admin" || required === "free" ? "pro" : required;
  const [unlock, setUnlock] = useState(false);
  return (
    <div
      dir="rtl"
      className={`relative overflow-hidden rounded-[22px] border border-[#d4af7a]/25 bg-[linear-gradient(145deg,#15100a,#0a0807_60%)] ${compact ? "p-4" : "p-6 sm:p-7"} shadow-[inset_0_1px_0_rgba(255,224,168,0.12)]`}
    >
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_60%_at_85%_0%,rgba(240,193,75,0.14),transparent_60%)]"
        aria-hidden
      />
      <div className="relative">
        <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-[#d4af7a]/70 [direction:ltr] [text-align:right] justify-end">
          <Lock className="size-3" /> {TIER_LABELS[tier]} · Omek OS
        </p>
        <h3 className={`mt-2 font-extrabold text-[#f0d9a8] [font-family:var(--font-heebo),sans-serif] ${compact ? "text-[16px]" : "text-[22px] sm:text-[26px]"}`}>
          {title ?? `נפתח במסלול ${TIER_LABELS[tier]}`}
        </h3>
        {!compact && (
          <ul className="mt-4 space-y-2 text-[14px] text-white/65 [font-family:var(--font-heebo),sans-serif]">
            {PERKS[tier].map((p) => (
              <li key={p} className="flex items-start gap-2">
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-[#d4af7a]" />
                {p}
              </li>
            ))}
          </ul>
        )}
        <div className={`flex flex-wrap gap-2 ${compact ? "mt-3" : "mt-6"}`}>
          <button
            type="button"
            onClick={() => setUnlock(true)}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-gradient-to-b from-[#f0d9a8] to-[#d4af7a] px-5 text-[13px] font-bold text-[#1a140c] shadow-[0_12px_32px_-14px_rgba(212,175,122,0.9)] transition hover:brightness-105 [font-family:var(--font-heebo),sans-serif]"
          >
            <Crown className="size-4" />
            שדרוג למסלול {TIER_LABELS[tier]}
          </button>
          {!compact && (
            <button
              type="button"
              onClick={() => setUnlock(true)}
              className="inline-flex min-h-[42px] items-center rounded-full border border-[#d4af7a]/30 px-5 text-[13px] font-semibold text-[#f0d9a8]/85 transition hover:bg-[#d4af7a]/10 [font-family:var(--font-heebo),sans-serif]"
            >
              יש לי קוד גישה
            </button>
          )}
        </div>
      </div>
      <UnlockModal open={unlock} onClose={() => setUnlock(false)} tier={tier} />
    </div>
  );
}
