"use client";

import Link from "next/link";
import {
  Crown,
  Hammer,
  Library,
  Presentation,
  ShieldCheck,
} from "lucide-react";
import { SiteHeader } from "../SiteHeader";
import { TIER_LABELS } from "@/lib/omek/taxonomy";
import { AdminTierSwitch } from "./AdminTierSwitch";
import { ACCENTS, type OsAccent } from "./theme";
import { useOsViewer } from "./useOsViewer";

const NAV = [
  { id: "library", href: "/library", label: "ספרייה", en: "Library", Icon: Library },
  { id: "forge", href: "/forge", label: "המפעל", en: "Forge", Icon: Hammer },
  { id: "studio", href: "/studio", label: "סטודיו", en: "Studio", Icon: Presentation },
  { id: "upgrade", href: "/upgrade", label: "מסלולים", en: "Plans", Icon: Crown },
] as const;

type OsShellProps = {
  accent: OsAccent;
  children: React.ReactNode;
  /** Header nav highlight */
  active: "library" | "forge" | "studio" | "upgrade" | "admin";
};

/** Shared chrome for every Omek OS page — Prompt Vault header, orb, mesh, OS bar. */
export function OsShell({ accent, active, children }: OsShellProps) {
  const skin = ACCENTS[accent];
  const viewer = useOsViewer();
  const headerActive =
    active === "library" || active === "forge" || active === "studio"
      ? active
      : "library";

  return (
    <div className="relative min-h-screen overflow-x-clip bg-[#050505] text-white">
      <div className="vault-grain" aria-hidden />
      <div className={`pointer-events-none fixed inset-0 z-0 ${skin.orb}`} aria-hidden />
      <div className="pointer-events-none fixed inset-0 z-0 lib-mesh opacity-70" aria-hidden />

      <SiteHeader active={headerActive} />

      <div className={`relative z-10 border-b ${skin.borderSoft} bg-black/40 backdrop-blur-xl`}>
        <div className="mobile-pad-x mx-auto flex max-w-[1400px] items-center gap-2 py-2.5 sm:px-6 lg:px-8">
          <nav className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto scrollbar-none" dir="rtl" aria-label="Omek OS">
            {NAV.map(({ id, href, label, Icon }) => {
              const on = active === id;
              return (
                <Link
                  key={id}
                  href={href}
                  className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold transition [font-family:var(--font-heebo),sans-serif] ${
                    on
                      ? `${skin.bgSoft} ${skin.text} ring-1 ${skin.border}`
                      : "text-white/50 hover:bg-white/[0.05] hover:text-white/85"
                  }`}
                >
                  <Icon className="size-3.5" aria-hidden />
                  {label}
                </Link>
              );
            })}
            {viewer.features.admin && (
              <Link
                href="/admin/vault"
                className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold transition [font-family:var(--font-heebo),sans-serif] ${
                  active === "admin"
                    ? "bg-white/[0.08] text-white ring-1 ring-white/25"
                    : "text-white/50 hover:bg-white/[0.05] hover:text-white/85"
                }`}
              >
                <ShieldCheck className="size-3.5" aria-hidden />
                ניהול
              </Link>
            )}
          </nav>
          <span
            className={`hidden shrink-0 items-center gap-2 rounded-full border ${skin.borderSoft} px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.18em] ${skin.textSoft} sm:inline-flex`}
          >
            <span className={`size-1.5 rounded-full ${viewer.ready ? "dash-live-dot bg-current" : "bg-white/20"}`} />
            {viewer.ready ? TIER_LABELS[viewer.tier] : "…"}
          </span>
        </div>
      </div>

      <div className="relative z-10">{children}</div>
      <AdminTierSwitch />
    </div>
  );
}

/** Mono eyebrow + giant hero title, exactly like /tools. */
export function OsHero({
  accent,
  eyebrow,
  title,
  sub,
  children,
}: {
  accent: OsAccent;
  eyebrow: string;
  title: string;
  sub: string;
  children?: React.ReactNode;
}) {
  const skin = ACCENTS[accent];
  return (
    <div className="mb-10 min-w-0 w-full" dir="rtl">
      <p className={`font-mono text-[11px] font-medium uppercase tracking-[0.28em] ${skin.textSoft} [direction:ltr] [text-align:right]`}>
        {eyebrow}
      </p>
      <h1 className="lib-hero-title mt-3 text-[clamp(3rem,9vw,6.6rem)] font-extrabold text-white">
        <span className={skin.text}>{title}</span>
        <span className="mt-1 block text-[0.34em] font-semibold tracking-[-0.03em] text-white/35 [font-family:var(--font-syne),sans-serif] [direction:ltr] [text-align:right]">
          {sub}
        </span>
      </h1>
      {children}
    </div>
  );
}
