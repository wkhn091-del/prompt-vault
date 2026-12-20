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
      className={`os-panel relative overflow-hidden rounded-[24px] border-[#d4af7a]/25 ${compact ? "p-4" : "p-6 sm:p-7"} shadow-[inset_0_1px_0_rgba(255,224,168,0.12)]`}
    >
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_60%_at_85%_0%,rgba(255,122,69,0.14),transparent_60%)]"
        aria-hidden
      />
      <div className="relative">
        <p className="flex items-center gap-1.5 text-[11px] font-semibold text-[#d4af7a] [font-family:var(--font-heebo),sans-serif]">
          <Lock className="size-3" /> נעול · מסלול {TIER_LABELS[tier]}
        </p>
        <h3 className={`mt-2 font-extrabold leading-snug text-white [font-family:var(--font-heebo),sans-serif] ${compact ? "text-[16px]" : "text-[22px] sm:text-[26px]"}`}>
          {title ?? `נפתח במסלול ${TIER_LABELS[tier]}`}
        </h3>
        {!compact && (
          <ul className="mt-4 space-y-2 text-[14px] text-white/65 [font-family:var(--font-heebo),sans-serif]">
            {PERKS[tier].map((p) => (
              <li key={p} className="flex items-start gap-2">
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-gradient-to-r from-[#ff7a45] to-[#ffb35c]" />
                {p}
              </li>
            ))}
          </ul>
        )}
        <div className={`flex flex-wrap gap-2 ${compact ? "mt-3" : "mt-6"}`}>
          <button
            type="button"
            onClick={() => setUnlock(true)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] px-5 text-[13px] font-bold text-[#1a0e08] shadow-[0_12px_30px_-14px_rgba(255,122,69,0.95)] transition hover:brightness-110 [font-family:var(--font-heebo),sans-serif]"
          >
            <Crown className="size-4" />
            שדרוג למסלול {TIER_LABELS[tier]}
          </button>
          {!compact && (
            <button
              type="button"
              onClick={() => setUnlock(true)}
              className="inline-flex min-h-[44px] items-center rounded-xl border border-[#d4af7a]/30 bg-[#d4af7a]/[0.05] px-5 text-[13px] font-semibold text-[#f0d9a8]/90 transition hover:bg-[#d4af7a]/[0.12] [font-family:var(--font-heebo),sans-serif]"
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
