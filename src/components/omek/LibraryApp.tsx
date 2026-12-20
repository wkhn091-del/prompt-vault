"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Layers, PlayCircle, Search } from "lucide-react";
import { authFetch } from "@/lib/auth-fetch";
import {
  KIND_LABELS,
  PROJECT_TYPE_LABELS,
  STAGE_LABELS,
} from "@/lib/omek/taxonomy";
import {
  ASSET_KINDS,
  PROJECT_TYPES,
  WORK_STAGES,
  type AssetKind,
  type ProjectType,
  type WorkStage,
} from "@/lib/omek/types";
import { AssetCard, type ClientAsset } from "./AssetCard";
import { AssetDrawer } from "./AssetDrawer";
import { OsHero, OsShell } from "./OsShell";
import { OsToast } from "./OsToast";
import { ACCENTS } from "./theme";
import { UpgradeCard } from "./UpgradeCard";

type LibraryResponse = {
  total: number;
  offset: number;
  items: ClientAsset[];
  facets: {
    types: Record<ProjectType, number>;
    stages: Record<WorkStage, number>;
    kinds: Record<AssetKind, number>;
  };
  catalogSize: number;
};

const PAGE = 36;
const skin = ACCENTS.library;

function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = window.setTimeout(() => setV(value), ms);
    return () => window.clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** Module 1 — unified super-library: formats, skills, tutorials, business templates. */
export function LibraryApp() {
  const [query, setQuery] = useState("");
  const [type, setType] = useState<ProjectType | null>(null);
  const [stage, setStage] = useState<WorkStage | null>(null);
  const [kind, setKind] = useState<AssetKind | null>(null);
  const [data, setData] = useState<LibraryResponse | null>(null);
  const [lessons, setLessons] = useState<ClientAsset[]>([]);
  const [items, setItems] = useState<ClientAsset[]>([]);
  /** Request key that finished last (success or failure) — drives loading state. */
  const [doneKey, setDoneKey] = useState<string | null>(null);
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const [open, setOpen] = useState<ClientAsset | null>(null);
  const [locked, setLocked] = useState<ClientAsset | null>(null);
  const [toast, setToast] = useState<{ msg: string; tone: "ok" | "warn" } | null>(null);
  const q = useDebounced(query.trim(), 220);
  const reqId = useRef(0);

  const params = useMemo(() => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (type) p.set("type", type);
    if (stage) p.set("stage", stage);
    if (kind) p.set("kind", kind);
    return p;
  }, [q, type, stage, kind]);

  /** Lessons strip shows only when browsing a project type without a kind filter. */
  const showLessonStrip = Boolean(type) && !kind;
  const requestKey = `${params.toString()}|${showLessonStrip ? 1 : 0}`;
  const loading = doneKey !== requestKey;
  const failed = failedKey === requestKey;

  useEffect(() => {
    const id = ++reqId.current;
    const key = requestKey;
    void (async () => {
      try {
        const main = new URLSearchParams(params);
        main.set("limit", String(PAGE));
        if (showLessonStrip) main.set("skipVideos", "1");
        const lessonParams = new URLSearchParams(params);
        lessonParams.set("kind", "video");
        lessonParams.set("limit", "8");
        const [res, lres] = await Promise.all([
          authFetch(`/api/os/library?${main.toString()}`),
          showLessonStrip
            ? authFetch(`/api/os/library?${lessonParams.toString()}`)
            : Promise.resolve(null),
        ]);
        if (!res.ok) throw new Error(String(res.status));
        const body = (await res.json()) as LibraryResponse;
        const lbody = lres && lres.ok ? ((await lres.json()) as LibraryResponse) : null;
        if (id !== reqId.current) return;
        setData(body);
        setItems(body.items);
        setLessons(lbody?.items ?? []);
        setFailedKey(null);
      } catch {
        if (id === reqId.current) setFailedKey(key);
      } finally {
        if (id === reqId.current) setDoneKey(key);
      }
    })();
  }, [params, showLessonStrip, requestKey]);

  async function loadMore() {
    if (!data) return;
    const p = new URLSearchParams(params);
    p.set("offset", String(items.length));
    p.set("limit", String(PAGE));
    if (showLessonStrip) p.set("skipVideos", "1");
    const res = await authFetch(`/api/os/library?${p.toString()}`);
    if (!res.ok) return;
    const body = (await res.json()) as LibraryResponse;
    setItems((prev) => [...prev, ...body.items]);
  }

  const showToast = useCallback((msg: string, tone: "ok" | "warn" = "ok") => setToast({ msg, tone }), []);
  const onLocked = useCallback((a: ClientAsset) => setLocked(a), []);

  return (
    <OsShell accent="library" active="library">
      <div className="mx-auto max-w-[1400px] px-4 pb-28 pt-8 sm:px-6 lg:px-10 lg:pt-12">
        <OsHero
          accent="library"
          eyebrow={`Omek OS · ${data?.catalogSize ?? "…"} assets`}
          title="ספריית־העל"
          sub="FORMATS · SKILLS · LESSONS"
        >
          <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-white/55 [font-family:var(--font-heebo),sans-serif]">
            כל הפורמטים, סקריפטי השיטה, הסקילים, השיעורים והתבניות העסקיות במקום אחד. בוחרים סוג פרויקט ושלב, צופים בשיעור, ומעתיקים את החומרים שלו.
          </p>
        </OsHero>

        <div className="relative mb-6 min-w-0">
          <Search className={`pointer-events-none absolute right-4 top-1/2 size-4 -translate-y-1/2 ${skin.textSoft}`} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            dir="rtl"
            enterKeyHint="search"
            placeholder="חיפוש: קליניקה, דף נחיתה, רילס, משחק מובייל…"
            className={`w-full rounded-2xl border ${skin.borderSoft} bg-black/50 py-3.5 pl-4 pr-11 text-[15px] text-white outline-none transition placeholder:text-white/25 focus:bg-black/70 ${skin.ring} [font-family:var(--font-heebo),sans-serif]`}
          />
        </div>

        <div className="mb-3" dir="rtl">
          <p className={`mb-2 font-mono text-[10px] uppercase tracking-[0.22em] ${skin.textSoft} [direction:ltr] [text-align:right]`}>
            Project type
          </p>
          <div className="flex flex-wrap gap-2">
            <FacetChip on={!type} onClick={() => { setType(null); setStage(null); }} label="הכול" />
            {PROJECT_TYPES.map((t) => (
              <FacetChip
                key={t}
                on={type === t}
                onClick={() => { setType(type === t ? null : t); setStage(null); }}
                label={PROJECT_TYPE_LABELS[t]}
                count={data?.facets.types[t]}
              />
            ))}
          </div>
        </div>

        <div className="mb-3" dir="rtl">
          <p className={`mb-2 font-mono text-[10px] uppercase tracking-[0.22em] ${skin.textSoft} [direction:ltr] [text-align:right]`}>
            Stage
          </p>
          <div className="flex flex-wrap gap-2">
            <FacetChip small on={!stage} onClick={() => setStage(null)} label="כל השלבים" />
            {WORK_STAGES.map((s) => (
              <FacetChip
                small
                key={s}
                on={stage === s}
                onClick={() => setStage(stage === s ? null : s)}
                label={STAGE_LABELS[s]}
                count={data?.facets.stages[s]}
              />
            ))}
          </div>
        </div>

        <div className="mb-10" dir="rtl">
          <div className="flex flex-wrap gap-2">
            <FacetChip small on={!kind} onClick={() => setKind(null)} label="כל הסוגים" />
            {ASSET_KINDS.map((k) => (
              <FacetChip
                small
                key={k}
                on={kind === k}
                onClick={() => setKind(kind === k ? null : k)}
                label={KIND_LABELS[k]}
                count={data?.facets.kinds[k]}
              />
            ))}
          </div>
        </div>

        {showLessonStrip && lessons.length > 0 && (
          <section className="mb-12" dir="rtl">
            <div className="mb-4 flex items-end justify-between gap-3 border-b border-[#38e5ff]/15 pb-3">
              <h2 className="flex items-center gap-2 text-[22px] font-extrabold tracking-tight text-white [font-family:var(--font-heebo),sans-serif] sm:text-[26px]">
                <PlayCircle className={`size-5 ${skin.text}`} />
                קודם צופים
              </h2>
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/25">
                {lessons.length} lessons
              </span>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
              {lessons.slice(0, 4).map((a) => (
                <AssetCard key={a.id} asset={a} onOpen={setOpen} onToast={showToast} onLocked={onLocked} />
              ))}
            </div>
          </section>
        )}

        <section dir="rtl">
          <div className="mb-4 flex items-end justify-between gap-3 border-b border-[#38e5ff]/15 pb-3">
            <h2 className="flex items-center gap-2 text-[22px] font-extrabold tracking-tight text-white [font-family:var(--font-heebo),sans-serif] sm:text-[26px]">
              <Layers className={`size-5 ${skin.text}`} />
              {showLessonStrip ? "ואז מעתיקים" : "כל החומרים"}
            </h2>
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/25">
              {loading ? "…" : data?.total ?? 0}
            </span>
          </div>

          {failed ? (
            <EmptyState title="הספרייה לא נטענה" body="בדקו חיבור ונסו לרענן." />
          ) : loading && !items.length ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-48 animate-pulse rounded-[20px] border border-white/[0.06] bg-white/[0.02]" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              title="אין תוצאה"
              body="נסו מילה אחרת או הסירו מסנן."
              action={() => { setQuery(""); setType(null); setStage(null); setKind(null); }}
            />
          ) : (
            <>
              <div className={`grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 transition-opacity ${loading ? "opacity-60" : ""}`}>
                {items.map((a) => (
                  <AssetCard key={a.id} asset={a} onOpen={setOpen} onToast={showToast} onLocked={onLocked} />
                ))}
              </div>
              {data && items.length < data.total && (
                <div className="mt-8 flex justify-center">
                  <button
                    type="button"
                    onClick={() => void loadMore()}
                    className={`rounded-full border ${skin.borderSoft} px-6 py-3 text-[13px] font-bold ${skin.text} transition hover:bg-[#38e5ff]/10 [font-family:var(--font-heebo),sans-serif]`}
                  >
                    עוד {Math.min(PAGE, data.total - items.length)} מתוך {data.total - items.length}
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </div>

      {open && (
        <AssetDrawer asset={open} onClose={() => setOpen(null)} onToast={showToast} onLocked={onLocked} />
      )}
      {locked && (
        <div
          className="fixed inset-0 z-[85] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setLocked(null)}
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
            <UpgradeCard required={locked.access} title={`«${locked.title}» נפתח במסלול מתקדם`} />
          </div>
        </div>
      )}
      <OsToast message={toast?.msg ?? null} tone={toast?.tone} onDone={() => setToast(null)} />
    </OsShell>
  );
}

function FacetChip({
  label,
  on,
  onClick,
  count,
  small = false,
}: {
  label: string;
  on: boolean;
  onClick: () => void;
  count?: number;
  small?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full font-semibold transition [font-family:var(--font-heebo),sans-serif] ${
        small ? "h-8 px-3 text-[12px]" : "h-10 px-4 text-[13px]"
      } ${
        on
          ? `bg-[#38e5ff] text-black ${skin.glow}`
          : "border border-white/[0.1] bg-white/[0.03] text-white/55 hover:border-[#38e5ff]/30 hover:text-white"
      }`}
    >
      {label}
      {typeof count === "number" && (
        <span className={`font-mono text-[10px] ${on ? "text-black/55" : "text-white/30"}`}>{count}</span>
      )}
    </button>
  );
}

function EmptyState({ title, body, action }: { title: string; body: string; action?: () => void }) {
  return (
    <div className="rounded-[28px] border border-dashed border-[#38e5ff]/25 bg-[rgba(56,229,255,0.03)] px-6 py-20 text-center" dir="rtl">
      <p className="lib-hero-title text-3xl font-bold text-white/80 [font-family:var(--font-heebo),sans-serif]">{title}</p>
      <p className="mt-2 text-[14px] text-white/45 [font-family:var(--font-heebo),sans-serif]">{body}</p>
      {action && (
        <button
          type="button"
          onClick={action}
          className="mt-6 rounded-full bg-[#38e5ff] px-5 py-2.5 text-[13px] font-bold text-black [font-family:var(--font-heebo),sans-serif]"
        >
          איפוס מסננים
        </button>
      )}
    </div>
  );
}
