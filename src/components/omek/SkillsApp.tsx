"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronDown, Library, Lock, MessagesSquare, Search, Star, UserRound } from "lucide-react";
import { authFetch } from "@/lib/auth-fetch";
import {
  SKILL_ACCESS_LABELS,
  SKILL_KIND_LABELS,
  SKILL_KINDS,
  type LibrarySkill,
  type OwnedSkill,
  type SkillKind,
} from "@/lib/omek/factory/catalog";
import { ForgeAssistant } from "./ForgeAssistant";
import { HeroStats, OsHero, OsShell } from "./OsShell";
import { SKILLS_CHANGED } from "./SkillDraftCard";
import { SkillPackageView } from "./SkillPackageView";

type Data = {
  signedIn: boolean;
  tier: string;
  ready: boolean;
  quota: { used: number; limit: number; remaining: number };
  library: LibrarySkill[];
  mine: OwnedSkill[];
};

type Tab = "build" | "library" | "mine";
const F = "[font-family:var(--font-heebo),sans-serif]";

/** /skills — the skill builder chat, the skill library and "my skills". */
export function SkillsApp() {
  const [tab, setTab] = useState<Tab>("build");
  const [data, setData] = useState<Data | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await authFetch("/api/os/skills", { cache: "no-store" });
      if (r.ok) setData((await r.json()) as Data);
    } catch {
      /* keep the last state */
    }
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => void load(), 0);
    const on = () => void load();
    window.addEventListener(SKILLS_CHANGED, on);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener(SKILLS_CHANGED, on);
    };
  }, [load]);

  const limitLabel = data ? (data.quota.limit >= 1000 ? "∞" : `${data.quota.remaining}/${data.quota.limit}`) : "…";

  return (
    <OsShell active="skills">
      <div className="min-w-0">
        <OsHero
          eyebrow="בונה הסקילים · ל-Claude Code ול-Cursor"
          title="רעיון אחד. סקיל ברמת סטודיו."
          sub="כותבים מה רוצים לבנות: אתר, אפליקציה, משחק או סרטון. בונה הסקילים שואל רק מה שחשוב, לומד מהסקילים של הסטודיו, ומחזיר סקיל מלא עם פרומפט פתיחה. מחברים ל-Claude או ל-Cursor ובונים."
          side={
            <HeroStats
              label="המסלול שלך"
              stats={[
                { n: data ? data.library.length : "…", label: "סקילים בספרייה" },
                { n: data ? data.mine.length : "…", label: "הסקילים שלי" },
                { n: limitLabel, label: "שמירות שנשארו החודש" },
                { n: data ? (SKILL_ACCESS_LABELS[data.tier as "free"] ?? (data.tier === "admin" ? "אדמין" : data.tier)) : "…", label: "מסלול" },
              ]}
            />
          }
        />

        <div className="-mx-1 mb-6 flex gap-2 overflow-x-auto px-1 pb-1 scrollbar-none" role="tablist">
          {([
            ["build", "לבנות סקיל", MessagesSquare],
            ["library", "ספריית הסקילים", Library],
            ["mine", "הסקילים שלי", UserRound],
          ] as const).map(([id, text, Icon]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`inline-flex h-11 shrink-0 items-center gap-2 rounded-xl px-4 text-[14px] font-bold transition ${F} ${
                tab === id
                  ? "bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] text-[#1a0e08] shadow-[0_8px_24px_-12px_rgba(255,122,69,0.85)]"
                  : "border border-white/[0.1] bg-white/[0.03] text-white/55 hover:border-[#ff7a45]/35 hover:text-white"
              }`}
            >
              <Icon className="size-4" /> {text}
              {id === "mine" && data?.mine.length ? <span className="os-num ms-0.5 text-[11px] opacity-70">{data.mine.length}</span> : null}
            </button>
          ))}
        </div>

        {tab === "build" && <ForgeAssistant variant="skills" />}
        {tab === "library" && <LibraryTab data={data} />}
        {tab === "mine" && <MineTab data={data} onBuild={() => setTab("build")} />}
      </div>
    </OsShell>
  );
}

function LibraryTab({ data }: { data: Data | null }) {
  const [kind, setKind] = useState<SkillKind | "all">("all");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  const list = useMemo(() => {
    const terms = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return (data?.library ?? []).filter(
      (s) =>
        (kind === "all" || s.kind === kind) &&
        terms.every((t) => `${s.title} ${s.summary ?? ""} ${s.domain ?? ""} ${s.styles.join(" ")}`.toLowerCase().includes(t)),
    );
  }, [data, kind, q]);
  const kinds = useMemo(() => SKILL_KINDS.filter((k) => data?.library.some((s) => s.kind === k)), [data]);

  if (!data) return <div className="h-64 animate-pulse rounded-[24px] bg-white/[0.03]" />;
  if (!data.library.length) {
    return (
      <Empty
        title="הספרייה מתמלאת"
        text="הסקילים של הסטודיו עוברים עכשיו בדיקת איכות ויופיעו כאן אחד אחד. בינתיים אפשר לבנות סקיל משלכם בלשונית הראשונה."
      />
    );
  }
  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 scrollbar-none">
          {(["all", ...kinds] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKind(k)}
              className={`h-9 shrink-0 rounded-full px-3.5 text-[12px] font-bold transition ${F} ${
                kind === k ? "bg-white text-black" : "border border-white/[0.12] text-white/55 hover:text-white"
              }`}
            >
              {k === "all" ? "הכול" : SKILL_KIND_LABELS[k]}
            </button>
          ))}
        </div>
        <label className="relative block sm:w-72">
          <Search className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-white/30" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="חיפוש: מספרה, משחק, כהה, תלת-ממד…"
            className={`w-full rounded-xl border border-[#ff7a45]/20 bg-black/55 px-3.5 py-2.5 pe-9 text-[16px] text-white outline-none placeholder:text-white/25 focus:border-[#ff7a45]/50 sm:text-[14px] ${F}`}
          />
        </label>
      </div>

      <div className="grid grid-flow-row-dense gap-3 md:grid-cols-2 2xl:grid-cols-3">
        {list.map((s) => (
          <article key={s.slug} className={`academy-card os-card overflow-hidden rounded-[22px] border border-white/[0.08] ${open === s.slug ? "md:col-span-2 2xl:col-span-3" : ""}`}>
            <button type="button" onClick={() => setOpen(open === s.slug ? null : s.slug)} className="flex w-full items-start gap-3 p-4 text-start">
              <span className="os-num flex size-11 shrink-0 items-center justify-center rounded-xl text-[14px] font-extrabold">{s.quality}</span>
              <span className="min-w-0 flex-1">
                <span className={`block text-[15px] font-extrabold leading-snug text-white ${F}`}>{s.title}</span>
                {s.summary && <span className={`mt-1 line-clamp-2 block text-[13px] leading-relaxed text-white/50 ${F}`}>{s.summary}</span>}
                <span className={`mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-white/45 ${F}`}>
                  <span className="rounded-full border border-white/[0.1] px-2 py-0.5">{SKILL_KIND_LABELS[s.kind]}</span>
                  {s.domain && <span className="rounded-full border border-white/[0.1] px-2 py-0.5" dir="ltr">{s.domain}</span>}
                  <span className="rounded-full border border-white/[0.1] px-2 py-0.5">גרסה {s.version}</span>
                  {s.locked ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#d4af7a]/30 bg-[#d4af7a]/[0.08] px-2 py-0.5 text-[#f0d9a8]">
                      <Lock className="size-3" /> {SKILL_ACCESS_LABELS[s.plan]}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/25 px-2 py-0.5 text-emerald-200/80">
                      <Star className="size-3" /> פתוח לך
                    </span>
                  )}
                </span>
              </span>
              <ChevronDown className={`mt-1 size-4 shrink-0 text-white/35 transition ${open === s.slug ? "rotate-180" : ""}`} />
            </button>
            {open === s.slug && (
              <div className="border-t border-white/[0.06] p-4">
                <SkillPackageView slug={s.slug} />
              </div>
            )}
          </article>
        ))}
      </div>
      {list.length === 0 && <p className={`py-10 text-center text-[14px] text-white/40 ${F}`}>אין סקיל שמתאים לחיפוש. אפשר לבנות אחד בלשונית הראשונה.</p>}
    </section>
  );
}

function MineTab({ data, onBuild }: { data: Data | null; onBuild: () => void }) {
  const [open, setOpen] = useState<string | null>(null);
  if (!data) return <div className="h-64 animate-pulse rounded-[24px] bg-white/[0.03]" />;
  if (!data.signedIn) return <Empty title="מתחברים כדי לשמור סקילים" text="כל סקיל שבונים נשמר כאן, מוכן להורדה או למשיכה דרך MCP." href="/login?next=/skills" cta="להתחברות" />;
  if (!data.mine.length) return <Empty title="עוד אין סקילים שמורים" text="בונים סקיל בשיחה, לוחצים על 'שמירה וקבלת החבילה', והוא מחכה כאן." onClick={onBuild} cta="לבנות סקיל ראשון" />;
  return (
    <section className="space-y-2.5">
      {data.mine.map((s) => (
        <article key={s.slug} className="os-panel overflow-hidden rounded-[20px]">
          <button type="button" onClick={() => setOpen(open === s.slug ? null : s.slug)} className="flex w-full items-center gap-3 p-4 text-start">
            <span className="os-num flex size-10 shrink-0 items-center justify-center rounded-xl text-[13px] font-extrabold">{s.quality}</span>
            <span className="min-w-0 flex-1">
              <span className={`block truncate text-[15px] font-bold text-white ${F}`}>{s.title}</span>
              <span className={`mt-0.5 block text-[12px] text-white/45 ${F}`}>
                {SKILL_KIND_LABELS[s.kind]} · {new Date(s.createdAt).toLocaleDateString("he-IL")} ·{" "}
                <span dir="ltr" className="font-mono text-[11px]">{s.slug}</span>
              </span>
            </span>
            <ChevronDown className={`size-4 shrink-0 text-white/35 transition ${open === s.slug ? "rotate-180" : ""}`} />
          </button>
          {open === s.slug && (
            <div className="border-t border-white/[0.06] p-4">
              <SkillPackageView slug={s.slug} />
            </div>
          )}
        </article>
      ))}
    </section>
  );
}

function Empty({ title, text, href, cta, onClick }: { title: string; text: string; href?: string; cta?: string; onClick?: () => void }) {
  const cls = `mt-6 inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] px-6 text-[14px] font-extrabold text-[#1a0e08] shadow-[0_12px_30px_-14px_rgba(255,122,69,0.95)] transition hover:brightness-110 ${F}`;
  return (
    <div className="os-panel relative overflow-hidden rounded-[28px] px-6 py-14 text-center sm:py-20">
      <div className="pointer-events-none absolute -top-20 left-1/2 h-48 w-96 -translate-x-1/2 rounded-full bg-[#ff7a45]/15 blur-[80px]" aria-hidden />
      <h2 className={`os-title relative text-[24px] font-extrabold sm:text-[30px] ${F}`}>{title}</h2>
      <p className={`relative mx-auto mt-2 max-w-md text-[14px] leading-relaxed text-white/50 ${F}`}>{text}</p>
      {cta && href && (
        <a href={href} className={`relative ${cls}`}>
          {cta}
        </a>
      )}
      {cta && onClick && (
        <button type="button" onClick={onClick} className={`relative ${cls}`}>
          {cta}
        </button>
      )}
    </div>
  );
}
