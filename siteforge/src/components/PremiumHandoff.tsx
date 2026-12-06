"use client";

import { GoldCoin } from "./academy/GoldCoin";

/**
 * Premium SSO receive screen — tokens from Vault → local Academy session.
 * Lean markup for fast first paint on PWA / cold start.
 */
export function PremiumHandoff({
  status,
  subtitle = "חיבור מאובטח · Prompt Vault → SiteForge",
}: {
  status: string;
  subtitle?: string;
}) {
  return (
    <div
      className="premium-handoff relative flex min-h-svh items-center justify-center overflow-hidden bg-[#070605] text-white"
      dir="rtl"
      role="status"
      aria-live="polite"
    >
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_45%_at_50%_20%,rgba(255,179,92,0.12),transparent_60%)]"
        aria-hidden
      />

      <div className="relative z-10 flex w-full max-w-[22rem] flex-col items-center px-6 text-center">
        <div className="premium-handoff-float relative mb-6 flex size-[4.75rem] items-center justify-center">
          <div className="relative flex size-[4.1rem] items-center justify-center rounded-full bg-[linear-gradient(145deg,#1a120c,#0c0907)] shadow-[0_0_28px_rgba(240,193,75,0.3),inset_0_1px_0_rgba(255,224,168,0.2)] ring-1 ring-[#c4a574]/35">
            <GoldCoin size={40} />
          </div>
        </div>

        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#c4a574]/90 [direction:ltr]">
          Premium Connect
        </p>
        <h1 className="bg-gradient-to-l from-[#ffe0a8] via-[#ffb35c] to-[#ff7a45] bg-clip-text text-[1.25rem] font-bold leading-snug text-transparent sm:text-[1.4rem]">
          {status}
        </h1>
        <p className="mt-2 text-[13px] leading-relaxed text-[#b9a89b]">{subtitle}</p>

        <div className="mt-7 h-[3px] w-full max-w-[12rem] overflow-hidden rounded-full bg-white/[0.08]">
          <div className="premium-handoff-bar h-full w-1/2 rounded-full bg-gradient-to-l from-[#ffe0a8] via-[#ffb35c] to-[#ff7a45]" />
        </div>
      </div>
    </div>
  );
}
