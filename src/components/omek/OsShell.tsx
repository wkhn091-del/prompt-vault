"use client";

import Link from "next/link";
import { ArrowUpRight, Lock } from "lucide-react";
import { SiteHeader } from "../SiteHeader";
import { ModeSwitcher } from "../ModeSwitcher";
import { TIER_LABELS } from "@/lib/omek/taxonomy";
import { AdminTierSwitch } from "./AdminTierSwitch";
import type { OsAccent } from "./theme";
import { useOsViewer } from "./useOsViewer";
import { OsMotion } from "./OsMotion";

const NAV = [
  { id: "hub", href: "/ai", label: "Omek AI", hint: "צ׳אט אחד: מנויים, תמונות, MCP ותזכורות" },
  { id: "library", href: "/library", label: "ספרייה", hint: "פורמטים, סקילים ושיעורים" },
  { id: "forge", href: "/forge", label: "המפעל", hint: "חבילת בנייה ב-30 שניות" },
  { id: "planner", href: "/planner", label: "המתכנן", hint: "בריף ללקוח, תוכנית ופרומפטים" },
  { id: "council", href: "/council", label: "חדר המלחמה", hint: "4 מודלים, דיון אחד, תוצר עובד" },
  { id: "skills", href: "/skills", label: "בונה הסקילים", hint: "סקיל מקצועי ל-Claude ול-Cursor" },
  { id: "brand", href: "/brand", label: "ערכת מותג", hint: "צבעים, גופנים וטון לכל פורמט" },
  { id: "max", href: "/max", label: "Max", hint: "מותג, בנייה, סרטון והשקה ברצף" },
  { id: "studio", href: "/studio", label: "סטודיו", hint: "דמו, בדיקה וסגירה" },
  { id: "upgrade", href: "/upgrade", label: "מסלולים", hint: "חינם, קורס ופרו" },
] as const;

const ADMIN_ITEM = { id: "admin", href: "/admin/vault", label: "ניהול", hint: "תכנים, קודים ומסלולים" } as const;

type OsShellProps = {
  /** Kept for call-site compatibility; every OS page shares one warm skin. */
  accent?: OsAccent;
  children: React.ReactNode;
  active: "hub" | "library" | "forge" | "planner" | "council" | "skills" | "brand" | "max" | "studio" | "upgrade" | "admin";
};

/** Shared chrome for every Omek OS page, in the /websites academy language. */
export function OsShell({ active, children }: OsShellProps) {
  const viewer = useOsViewer();
  const items = viewer.features.admin ? [...NAV, ADMIN_ITEM] : [...NAV];
  const locked = viewer.ready && viewer.tier !== "pro" && viewer.tier !== "admin";

  return (
    <div className="relative min-h-svh overflow-x-clip bg-[#070605] text-white">
      <div className="pointer-events-none fixed inset-0 z-0 academy-orb" aria-hidden />
      <div className="pointer-events-none fixed inset-0 z-0 academy-mesh" aria-hidden />
      <div className="pointer-events-none fixed inset-0 z-0 academy-grain" aria-hidden />
      <div className="pointer-events-none fixed inset-0 z-0 academy-vignette" aria-hidden />

      <SiteHeader active="os" />

      <div className="relative z-10 border-b border-[#ff7a45]/12 bg-black/35 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1400px] items-center gap-3 px-3 py-2 sm:px-6 lg:px-8">
          <ModeSwitcher active="os" />
          <p className="ms-auto hidden items-center gap-2 text-[12px] text-[#ff9a6c]/75 [font-family:var(--font-heebo),sans-serif] sm:flex" dir="rtl">
            <span className={`size-1.5 rounded-full ${viewer.ready ? "bg-[#ff7a45] shadow-[0_0_10px_rgba(255,122,69,0.9)]" : "bg-white/20"}`} />
            {viewer.ready ? `המסלול שלך: ${TIER_LABELS[viewer.tier]}` : "…"}
            {viewer.previewing && <span className="text-white/40">(תצוגה)</span>}
          </p>
        </div>
      </div>

      <div className="relative z-10 mx-auto grid w-full min-w-0 max-w-[1400px] lg:grid-cols-[252px_minmax(0,1fr)]" dir="rtl">
        <aside className="min-w-0 w-full max-w-full overflow-hidden border-b border-white/[0.06] lg:sticky lg:top-[72px] lg:max-h-[calc(100svh-72px)] lg:overflow-y-auto lg:border-b-0 lg:border-e lg:border-[#ff7a45]/12">
          <div className="min-w-0 px-3 py-4 sm:px-6 lg:px-4 lg:py-7">
            <div className="mb-3 hidden lg:block">
              <p className="text-[11px] font-semibold tracking-[0.04em] text-[#ff9a6c]/90">Omek OS</p>
              <p className="mt-0.5 text-[11px] text-white/35 [font-family:var(--font-heebo),sans-serif]">
                מערכת אחת, מהרעיון ועד הלקוח
              </p>
            </div>
            <nav className="chip-rail scrollbar-none" aria-label="Omek OS">
              {items.map((item, i) => {
                const on = active === item.id;
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    aria-current={on ? "page" : undefined}
                    className={`group min-h-[40px] rounded-xl px-3 py-2 text-[13px] transition [font-family:var(--font-heebo),sans-serif] lg:w-full lg:py-2.5 lg:text-right ${
                      on
                        ? "os-shine bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] font-semibold text-[#1a0e08] shadow-[0_10px_28px_-14px_rgba(255,122,69,0.9)]"
                        : "bg-white/[0.03] font-medium text-white/60 hover:bg-white/[0.06] hover:text-white/90"
                    }`}
                  >
                    <span className={`font-mono text-[10px] ${on ? "text-[#1a0e08]/55" : "text-[#ff7a45]/60"}`} dir="ltr">
                      {String(i + 1).padStart(2, "0")}
                    </span>{" "}
                    <span>{item.label}</span>
                    <span className={`mt-0.5 hidden text-[11px] font-normal lg:block ${on ? "text-[#1a0e08]/65" : "text-white/35"}`}>
                      {item.hint}
                    </span>
                  </Link>
                );
              })}
            </nav>

            {locked && (
              <Link
                href="/upgrade"
                className="academy-card os-card mt-6 hidden rounded-2xl border border-white/[0.08] p-4 lg:block"
              >
                <p className="flex items-center gap-1.5 text-[11px] font-semibold text-[#d4af7a]">
                  <Lock className="size-3" aria-hidden />
                  {TIER_LABELS[viewer.tier]}
                </p>
                <p className="mt-1.5 text-[13px] font-bold leading-snug text-white [font-family:var(--font-heebo),sans-serif]">
                  חלק מהכלים עדיין נעולים
                </p>
                <span className="mt-2 inline-flex items-center gap-1 text-[12px] font-semibold text-[#ff9a6c]">
                  לראות מה נפתח
                  <ArrowUpRight className="size-3.5 -rotate-90" aria-hidden />
                </span>
              </Link>
            )}
          </div>
        </aside>

        <main className="relative mobile-dock-clear w-full min-w-0 max-w-full overflow-x-clip px-4 pb-24 pt-5 sm:px-6 sm:pt-8 lg:px-10 lg:pt-10">
          <div
            className="pointer-events-none absolute inset-x-3 top-2 bottom-4 -z-10 academy-stage sm:inset-x-4 lg:inset-x-6"
            aria-hidden
          />
          <div className="os-page-in min-w-0">{children}</div>
          <OsMotion />
        </main>
      </div>
      <AdminTierSwitch />
    </div>
  );
}

/** Orange label, large bold Hebrew title, muted description, warm hairline. */
export function OsHero({
  eyebrow,
  title,
  sub,
  children,
  side,
}: {
  accent?: OsAccent;
  eyebrow: string;
  title: string;
  sub: string;
  children?: React.ReactNode;
  /** Optional panel shown beside the title on wide screens (below it on phones). */
  side?: React.ReactNode;
}) {
  return (
    <header className="os-fade mb-9 min-w-0 w-full" dir="rtl">
      <div className={side ? "grid items-end gap-6 xl:grid-cols-[minmax(0,1fr)_340px] xl:gap-10" : ""}>
        <div className="min-w-0">
          <p className="inline-flex items-center gap-2 text-[12px] font-semibold text-[#ff9a6c] [font-family:var(--font-heebo),sans-serif]">
            <span className="h-px w-7 bg-gradient-to-l from-[#ff7a45] to-transparent" aria-hidden />
            {eyebrow}
          </p>
          <h1 className="os-title os-title-in mt-3 text-[clamp(2.2rem,4.8vw,3.6rem)] font-extrabold [font-family:var(--font-heebo),sans-serif]">
            {title}
          </h1>
          <p className="mt-3 max-w-xl text-[14px] leading-relaxed text-white/50 [font-family:var(--font-heebo),sans-serif] sm:text-[15px]">
            {sub}
          </p>
          {children}
        </div>
        {side && <div className="hidden min-w-0 xl:block">{side}</div>}
      </div>
      <div className="os-hairline os-line-grow mt-8" aria-hidden />
    </header>
  );
}

/** A small numbered list panel for the hero side slot. */
export function HeroSteps({ label, items }: { label: string; items: { title: string; hint: string }[] }) {
  return (
    <div className="os-panel relative overflow-hidden rounded-[24px] p-4 sm:p-5">
      <div className="pointer-events-none absolute -top-14 left-6 h-28 w-48 rounded-full bg-[#ff7a45]/15 blur-3xl" aria-hidden />
      <p className="relative mb-3 text-[11px] font-semibold text-[#ff9a6c]/90 [font-family:var(--font-heebo),sans-serif]">{label}</p>
      <ol className="relative space-y-2">
        {items.map((it, i) => (
          <li key={it.title} className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-black/25 px-3 py-2.5">
            <span className="os-num size-7 shrink-0 rounded-full font-mono text-[11px]" dir="ltr">
              {String(i + 1).padStart(2, "0")}
            </span>
            <span className="min-w-0 [font-family:var(--font-heebo),sans-serif]">
              <span className="block truncate text-[13px] font-bold text-white">{it.title}</span>
              <span className="block truncate text-[11px] text-white/40">{it.hint}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Big-number tiles for the hero side slot. */
export function HeroStats({ label, stats }: { label: string; stats: { n: number | string; label: string }[] }) {
  return (
    <div className="os-panel relative overflow-hidden rounded-[24px] p-4 sm:p-5">
      <div className="pointer-events-none absolute -top-14 left-6 h-28 w-48 rounded-full bg-[#ff7a45]/15 blur-3xl" aria-hidden />
      <p className="relative mb-3 text-[11px] font-semibold text-[#ff9a6c]/90 [font-family:var(--font-heebo),sans-serif]">{label}</p>
      <div className="relative grid grid-cols-2 gap-2">
        {stats.map((s) => (
          <div key={s.label} className="rounded-xl border border-white/[0.06] bg-black/25 px-3 py-3">
            <p className="bg-gradient-to-l from-[#ff7a45] to-[#ffb35c] bg-clip-text font-mono text-[26px] font-bold leading-none text-transparent" dir="ltr">
              {s.n}
            </p>
            <p className="mt-1.5 text-[12px] text-white/50 [font-family:var(--font-heebo),sans-serif]">{s.label}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
