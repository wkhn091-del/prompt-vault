"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Box,
  Building2,
  CalendarClock,
  Check,
  ChevronDown,
  ClipboardList,
  Copy,
  Download,
  FileCode2,
  Film,
  Gamepad2,
  LayoutTemplate,
  ListOrdered,
  Lock,
  PlayCircle,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Wand2,
} from "lucide-react";
import { authFetch } from "@/lib/auth-fetch";
import {
  PLANNER_PRODUCTS,
  PLANNER_STYLES,
  PLANNER_TOOLS,
  PLANNER_TOOL_INFO,
  briefFor,
  productById,
  type PlannerInput,
  type PlannerPackage,
  type PlannerTool,
} from "@/lib/omek/planner-catalog";
import type { AccessTier } from "@/lib/omek/types";
import { HeroSteps, OsHero, OsShell } from "./OsShell";
import { OsToast } from "./OsToast";
import { copyPlainText } from "./protected-copy";
import { UpgradeCard } from "./UpgradeCard";
import { useOsViewer } from "./useOsViewer";

const STORE = "omek-planner-v1";
export const ARCHITECT_DRAFT = "omek-architect-draft";

const ICONS: Record<string, typeof Box> = {
  landing: LayoutTemplate,
  business: Building2,
  booking: CalendarClock,
  shop: ShoppingBag,
  app: Smartphone,
  site3d: Box,
  game: Gamepad2,
  agent: Bot,
  reels: Film,
};

const BRIEF_MAX = { name: 80, field: 200, city: 200, audience: 200, goal: 200 } as const;

type Draft = Omit<PlannerInput, "tool"> & { tool: PlannerTool | null };

const EMPTY: Draft = {
  productId: "",
  business: { name: "", field: "", city: "", audience: "", goal: "", description: "" },
  styles: [],
  colors: "",
  reference: "",
  features: [],
  tool: null,
};

type Result = PlannerPackage & { upgradeTo: AccessTier | null };

const input =
  "w-full rounded-xl border border-[#ff7a45]/20 bg-black/55 px-4 py-3 text-[16px] text-white outline-none transition placeholder:text-white/25 focus:border-[#ff7a45]/50 focus:shadow-[0_0_0_3px_rgba(255,122,69,0.12)] [font-family:var(--font-heebo),sans-serif] sm:text-[15px]";
const label = "mb-1.5 block text-[12px] font-semibold text-white/55 [font-family:var(--font-heebo),sans-serif]";

/** /planner: a client brief in six steps, out comes a full build package. */
export function PlannerApp() {
  const viewer = useOsViewer();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [d, setD] = useState<Draft>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [toast, setToast] = useState<{ msg: string; tone: "ok" | "warn" } | null>(null);

  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        const raw = sessionStorage.getItem(STORE);
        if (raw) {
          const saved = JSON.parse(raw) as { step: number; d: Draft };
          const options = briefFor(saved.d.productId ?? "").style.options;
          setD({
            ...EMPTY,
            ...saved.d,
            business: { ...EMPTY.business, ...saved.d.business },
            styles: (saved.d.styles ?? []).filter((s) => options.includes(s)),
          });
          setStep(Math.min(saved.step, 4));
        }
      } catch {
        /* ignore */
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORE, JSON.stringify({ step, d }));
    } catch {
      /* ignore */
    }
  }, [step, d]);

  const product = d.productId ? productById(d.productId) : undefined;
  const brief = briefFor(d.productId);
  const steps = ["מה בונים", brief.step, brief.style.step, "יכולות", "כלי", "החבילה"];
  const styleOptions = PLANNER_STYLES.filter((s) => brief.style.options.includes(s.id));

  const canNext = useMemo(() => {
    if (step === 0) return Boolean(product);
    if (step === 1) return d.business.description.trim().length >= 3;
    if (step === 4) return Boolean(d.tool);
    return true;
  }, [step, product, d]);

  function go(n: number) {
    setStep(n);
    window.setTimeout(() => document.getElementById("planner-top")?.scrollIntoView({ behavior: "smooth", block: "start" }), 30);
  }

  /** Switching to another kind of project drops the brief, styles and features that belong to the old one. */
  function pickProduct(id: string) {
    if (id === d.productId) return;
    const p = productById(id);
    const next = briefFor(id);
    const sameKind = Boolean(d.productId) && briefFor(d.productId).kind === next.kind;
    const typed = Object.values(d.business).some((v) => (v ?? "").trim());
    const styles = d.styles.filter((s) => next.style.options.includes(s));
    setD({
      ...d,
      productId: id,
      business: sameKind ? d.business : EMPTY.business,
      styles,
      features: p?.defaults ?? [],
    });
    setResult(null);
    if (d.productId && ((!sameKind && typed) || styles.length < d.styles.length)) {
      setToast({ msg: `עברנו ל${p?.label ?? "סוג חדש"}: השדות, הסגנונות והיכולות הותאמו מחדש`, tone: "ok" });
    }
  }

  async function generate() {
    if (!d.tool || !product) return;
    setBusy(true);
    setError(null);
    try {
      const res = await authFetch("/api/os/planner", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...d, tool: d.tool }),
      });
      const body = (await res.json().catch(() => ({}))) as Result & { error?: string };
      if (!res.ok) {
        setError(body.error || "לא הצלחנו להרכיב את החבילה");
        return;
      }
      setResult(body);
      go(5);
    } catch {
      setError("אין חיבור כרגע. נסו שוב.");
    } finally {
      setBusy(false);
    }
  }

  function toArchitect() {
    if (!product) return;
    const lines = [
      `אני רוצה לבנות ${product.label}${d.business.name ? ` · ${d.business.name}` : ""}.`,
      d.business.description,
      ...brief.fields.filter((f) => f.key !== "name").map((f) => (d.business[f.key] ?? "").trim() && `${f.label}: ${d.business[f.key]}`),
      d.styles.length ? `${brief.style.title}: ${d.styles.join(", ")}` : "",
      d.colors && `צבעים: ${d.colors}`,
      d.features.length ? `יכולות: ${product.features.filter((f) => d.features.includes(f.id)).map((f) => f.label).join(", ")}` : "",
      d.tool ? `אני עובד עם ${PLANNER_TOOL_INFO[d.tool].label}.` : "",
      "תבנה לי את הפורמט הכי חזק שיש לפרויקט הזה.",
    ].filter(Boolean);
    try {
      sessionStorage.setItem(ARCHITECT_DRAFT, lines.join("\n"));
    } catch {
      /* ignore */
    }
    router.push("/forge");
  }

  return (
    <OsShell active="planner">
      <div className="min-w-0">
        <OsHero
          eyebrow="המתכנן · למי שבונה עם AI"
          title="מה תרצו לבנות?"
          sub="בוחרים מה בונים, סגנון ויכולות, ומקבלים תוכנית עבודה ופרומפטים מוכנים לפי הסדר. מיועד למי שיש מנוי בתשלום ל־Claude, Cursor, ChatGPT או Google AI Studio."
          side={
            <HeroSteps
              label="מה מקבלים"
              items={[
                { title: "תוכנית עבודה", hint: "אבני דרך ובדיקה בכל שלב" },
                { title: "פרומפטים לפי הסדר", hint: "מהקמה ועד מוכן למכור" },
                { title: "קבצים לכלי שלכם", hint: "CLAUDE.md, ‎.cursor/rules, הוראות מערכת" },
                { title: "חומרים מהכספת", hint: "הפורמטים והסקילים שמתאימים" },
              ]}
            />
          }
        />

        {/* Stepper */}
        <ol id="planner-top" className="mb-6 grid scroll-mt-40 grid-cols-6 gap-1.5 sm:gap-2" aria-label="שלבים">
          {steps.map((s, i) => {
            const done = i < step;
            const on = i === step;
            const reachable = i <= step || (i === 5 && result);
            return (
              <li key={i} className="min-w-0">
                <button
                  type="button"
                  disabled={!reachable}
                  onClick={() => reachable && go(i)}
                  className="group flex w-full min-w-0 flex-col gap-1.5 text-right disabled:cursor-default"
                >
                  <span
                    className={`h-1.5 w-full rounded-full transition-all duration-500 ${
                      done ? "bg-[#ff7a45]" : on ? "bg-gradient-to-l from-[#ff7a45] to-[#ffb35c] shadow-[0_0_12px_rgba(255,122,69,0.7)]" : "bg-white/[0.08]"
                    }`}
                  />
                  <span className={`hidden truncate text-[12px] font-semibold sm:block [font-family:var(--font-heebo),sans-serif] ${on ? "text-white" : done ? "text-white/60" : "text-white/30"}`}>
                    <span className="font-mono text-[10px] text-[#ff7a45]/70" dir="ltr">{String(i + 1).padStart(2, "0")}</span> {s}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
        <p className="-mt-3 mb-5 text-[12px] font-semibold text-white/60 sm:hidden [font-family:var(--font-heebo),sans-serif]">
          שלב {step + 1} מתוך 6: {steps[step]}
        </p>

        {step < 5 && (
          <section className="os-panel os-fade relative overflow-clip rounded-[28px] p-4 sm:p-7" key={step}>
            <div className="pointer-events-none absolute -top-20 left-10 h-48 w-80 rounded-full bg-[#ff7a45]/12 blur-[80px]" aria-hidden />

            {step === 0 && (
              <div className="relative">
                <StepTitle n={1} title="מה בונים?" sub="בוחרים את סוג הפרויקט. אפשר לשנות אחר כך." />
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-3">
                  {PLANNER_PRODUCTS.map((p) => {
                    const Icon = ICONS[p.id] ?? Box;
                    const on = d.productId === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => pickProduct(p.id)}
                        aria-pressed={on}
                        className={`relative flex min-h-[112px] flex-col items-start justify-between rounded-2xl border p-4 text-right transition duration-300 ${
                          on
                            ? "border-[#ff7a45]/60 bg-gradient-to-b from-[#ff7a45]/[0.16] to-[#ff7a45]/[0.04] shadow-[0_14px_34px_-18px_rgba(255,122,69,0.9),inset_0_1px_0_rgba(255,179,92,0.18)]"
                            : "border-white/[0.08] bg-gradient-to-b from-[#16120f] to-[#0c0a09] hover:-translate-y-0.5 hover:border-[#ff7a45]/35"
                        }`}
                      >
                        <span className="flex w-full items-center justify-between">
                          <Icon className={`size-6 ${on ? "text-[#ffb08a]" : "text-white/45"}`} aria-hidden />
                          {on && <span className="os-num size-6 rounded-full"><Check className="size-3.5" /></span>}
                        </span>
                        <span className="[font-family:var(--font-heebo),sans-serif]">
                          <span className={`block text-[15px] font-extrabold ${on ? "text-white" : "text-white/85"}`}>{p.label}</span>
                          <span className="block text-[12px] text-white/45">{p.hint}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="relative">
                <StepTitle n={2} title={brief.step} sub={brief.sub} />
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block sm:col-span-2">
                    <span className={label}>{brief.description.label}</span>
                    <textarea
                      rows={3}
                      maxLength={1200}
                      value={d.business.description}
                      onChange={(e) => setD({ ...d, business: { ...d.business, description: e.target.value } })}
                      placeholder={brief.description.placeholder}
                      className={`${input} resize-none`}
                    />
                  </label>
                  {brief.fields.map((f) => (
                    <label key={f.key} className={`block ${f.wide ? "sm:col-span-2" : ""}`}>
                      <span className={label}>{f.label}</span>
                      <input
                        value={d.business[f.key] ?? ""}
                        maxLength={BRIEF_MAX[f.key]}
                        onChange={(e) => setD({ ...d, business: { ...d.business, [f.key]: e.target.value } })}
                        placeholder={f.placeholder}
                        className={input}
                      />
                    </label>
                  ))}
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="relative">
                <StepTitle n={3} title={brief.style.title} sub={brief.style.sub} />
                <div className={`grid grid-cols-2 gap-2.5 ${styleOptions.length === 4 ? "sm:grid-cols-4" : "sm:grid-cols-3"}`}>
                  {styleOptions.map((s) => {
                    const on = d.styles.includes(s.id);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() =>
                          setD({ ...d, styles: on ? d.styles.filter((x) => x !== s.id) : [...d.styles, s.id].slice(-2) })
                        }
                        className={`group overflow-hidden rounded-2xl border text-right transition duration-300 ${
                          on ? "border-[#ff7a45]/60 shadow-[0_14px_34px_-18px_rgba(255,122,69,0.9)]" : "border-white/[0.08] hover:border-[#ff7a45]/35"
                        }`}
                      >
                        <span className="flex h-16 w-full" aria-hidden>
                          <span className="flex-[3]" style={{ background: s.swatch[0] }} />
                          <span className="flex-[1]" style={{ background: s.swatch[1] }} />
                          <span className="flex-[1]" style={{ background: s.swatch[2] }} />
                        </span>
                        <span className="flex items-center justify-between bg-gradient-to-b from-[#16120f] to-[#0c0a09] px-3 py-2.5">
                          <span className={`text-[14px] font-bold [font-family:var(--font-heebo),sans-serif] ${on ? "text-white" : "text-white/70"}`}>{s.label}</span>
                          {on && <span className="os-num size-5 rounded-full"><Check className="size-3" /></span>}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className={label}>{brief.colors.label}</span>
                    <input value={d.colors ?? ""} maxLength={120} onChange={(e) => setD({ ...d, colors: e.target.value })} placeholder={brief.colors.placeholder} className={input} />
                  </label>
                  <label className="block">
                    <span className={label}>{brief.reference.label}</span>
                    <input
                      value={d.reference ?? ""}
                      maxLength={200}
                      dir={brief.reference.ltr ? "ltr" : "rtl"}
                      onChange={(e) => setD({ ...d, reference: e.target.value })}
                      placeholder={brief.reference.placeholder}
                      className={`${input} ${brief.reference.ltr ? "text-left" : ""}`}
                    />
                  </label>
                </div>
              </div>
            )}

            {step === 3 && product && (
              <div className="relative">
                <StepTitle n={4} title="יכולות" sub={`מה צריך להיות ב${product.label}? כל יכולת הופכת לשלב עם דרישות ובדיקה.`} />
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {product.features.map((f) => {
                    const on = d.features.includes(f.id);
                    return (
                      <button
                        key={f.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setD({ ...d, features: on ? d.features.filter((x) => x !== f.id) : [...d.features, f.id] })}
                        className={`flex items-start gap-3 rounded-2xl border p-3.5 text-right transition ${
                          on ? "border-[#ff7a45]/50 bg-[#ff7a45]/[0.07]" : "border-white/[0.08] bg-black/25 hover:border-[#ff7a45]/30"
                        }`}
                      >
                        <span className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-lg border ${on ? "border-transparent bg-gradient-to-br from-[#ff7a45] to-[#ffb35c] text-[#1a0e08]" : "border-white/20"}`}>
                          {on && <Check className="size-4" />}
                        </span>
                        <span className="min-w-0 [font-family:var(--font-heebo),sans-serif]">
                          <span className="block text-[14px] font-bold text-white">{f.label}</span>
                          <span className="line-clamp-2 block text-[12px] leading-relaxed text-white/45">{f.spec}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="relative">
                <StepTitle n={5} title="באיזה כלי בונים?" sub="החבילה מותאמת לכלי: קבצי החוקים, ההוראות ואיך מתחילים." />
                <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
                  {PLANNER_TOOLS.map((t) => {
                    const on = d.tool === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setD({ ...d, tool: t })}
                        className={`flex min-h-[86px] flex-col justify-between rounded-2xl border p-4 text-right transition ${
                          on
                            ? "border-[#ff7a45]/60 bg-gradient-to-b from-[#ff7a45]/[0.16] to-[#ff7a45]/[0.04] shadow-[0_14px_34px_-18px_rgba(255,122,69,0.9)]"
                            : "border-white/[0.08] bg-gradient-to-b from-[#16120f] to-[#0c0a09] hover:border-[#ff7a45]/35"
                        }`}
                      >
                        <span className="flex items-center justify-between">
                          <span className="text-[16px] font-extrabold text-white" dir="ltr">{PLANNER_TOOL_INFO[t].label}</span>
                          {on && <span className="os-num size-6 rounded-full"><Check className="size-3.5" /></span>}
                        </span>
                        <span className="text-[12px] text-white/45 [font-family:var(--font-heebo),sans-serif]">{PLANNER_TOOL_INFO[t].hint}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-4 flex items-center gap-2 rounded-xl border border-white/[0.07] bg-black/25 px-4 py-3 text-[12px] text-white/50 [font-family:var(--font-heebo),sans-serif]">
                  <Sparkles className="size-4 shrink-0 text-[#ff9a6c]" />
                  הפרומפטים נבנו לעבודה עם מודל חזק במנוי בתשלום. בגרסאות החינמיות התוצאה חלשה יותר.
                </p>
              </div>
            )}

            {error && (
              <p className="relative mt-5 rounded-xl border border-[#ffb35c]/30 bg-[#ff7a45]/[0.07] px-4 py-3 text-[13px] text-white/80 [font-family:var(--font-heebo),sans-serif]">
                {error}
              </p>
            )}

            {/* Nav */}
            <div className="sticky bottom-[calc(4.6rem+env(safe-area-inset-bottom))] z-10 -mx-4 mt-6 flex items-center gap-2 border-t border-[#ff7a45]/12 bg-[#0d0a08]/95 px-4 py-3 backdrop-blur-xl sm:static sm:mx-0 sm:border-t-0 sm:bg-transparent sm:px-0 sm:py-0 sm:backdrop-blur-none">
              {step > 0 && (
                <button
                  type="button"
                  onClick={() => go(step - 1)}
                  className="inline-flex min-h-[50px] items-center gap-1.5 rounded-xl border border-white/[0.12] bg-white/[0.03] px-4 text-[14px] font-semibold text-white/70 transition hover:border-[#ff7a45]/35 hover:text-white [font-family:var(--font-heebo),sans-serif]"
                >
                  <ArrowRight className="size-4" /> הקודם
                </button>
              )}
              {step < 4 ? (
                <button
                  type="button"
                  disabled={!canNext}
                  onClick={() => go(step + 1)}
                  className="inline-flex min-h-[50px] flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] px-6 text-[15px] font-extrabold text-[#1a0e08] shadow-[0_14px_34px_-14px_rgba(255,122,69,0.95)] transition hover:brightness-110 disabled:opacity-40 sm:flex-none [font-family:var(--font-heebo),sans-serif]"
                >
                  הבא <ArrowLeft className="size-4" />
                </button>
              ) : viewer.ready && !viewer.signedIn ? (
                <a
                  href="/login?next=/planner"
                  className="inline-flex min-h-[50px] flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] px-6 text-[15px] font-extrabold text-[#1a0e08] sm:flex-none [font-family:var(--font-heebo),sans-serif]"
                >
                  <Lock className="size-4" /> מתחברים ומקבלים את החבילה
                </a>
              ) : (
                <button
                  type="button"
                  disabled={!canNext || busy}
                  onClick={() => void generate()}
                  className="inline-flex min-h-[50px] flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] px-6 text-[15px] font-extrabold text-[#1a0e08] shadow-[0_14px_34px_-14px_rgba(255,122,69,0.95)] transition hover:brightness-110 disabled:opacity-40 sm:flex-none [font-family:var(--font-heebo),sans-serif]"
                >
                  <Wand2 className={`size-4 ${busy ? "animate-pulse" : ""}`} />
                  {busy ? "מרכיבים את החבילה…" : "הרכבת החבילה"}
                </button>
              )}
              {product && step > 0 && (
                <span className="ms-auto hidden items-center gap-2 text-[12px] text-white/40 md:flex [font-family:var(--font-heebo),sans-serif]">
                  {(() => {
                    const Icon = ICONS[product.id] ?? Box;
                    return <Icon className="size-4 text-[#ff9a6c]" />;
                  })()}
                  {product.label}
                  {d.tool ? ` · ${PLANNER_TOOL_INFO[d.tool].label}` : ""}
                </span>
              )}
            </div>
          </section>
        )}

        {step === 5 && result && (
          <ResultView
            result={result}
            onToast={(msg, tone = "ok") => setToast({ msg, tone })}
            onEdit={() => go(0)}
            onArchitect={toArchitect}
          />
        )}
      </div>
      <OsToast message={toast?.msg ?? null} tone={toast?.tone} onDone={() => setToast(null)} />
    </OsShell>
  );
}

function StepTitle({ n, title, sub }: { n: number; title: string; sub: string }) {
  return (
    <div className="mb-5 flex items-start gap-3">
      <span className="os-num size-9 shrink-0 rounded-full font-mono text-[13px]" dir="ltr">{String(n).padStart(2, "0")}</span>
      <div className="[font-family:var(--font-heebo),sans-serif]">
        <h2 className="text-[20px] font-extrabold leading-tight text-white sm:text-[24px]">{title}</h2>
        <p className="mt-1 text-[13px] text-white/45 sm:text-[14px]">{sub}</p>
      </div>
    </div>
  );
}

type Tab = "plan" | "prompts" | "files" | "start";

function ResultView({
  result,
  onToast,
  onEdit,
  onArchitect,
}: {
  result: Result;
  onToast: (m: string, t?: "ok" | "warn") => void;
  onEdit: () => void;
  onArchitect: () => void;
}) {
  const [tab, setTab] = useState<Tab>("prompts");
  const lockedCount = result.prompts.filter((p) => p.locked).length;

  async function copy(text: string, what: string) {
    const ok = await copyPlainText(text);
    onToast(ok ? `${what} הועתק` : "הדפדפן חסם העתקה", ok ? "ok" : "warn");
  }

  function downloadAll() {
    const parts = [
      result.plan,
      "\n---\n# איך מתחילים\n" + result.howTo.map((h, i) => `${i + 1}. ${h}`).join("\n"),
      ...result.files.map((f) => `\n---\n# קובץ: ${f.filename}\n${f.note}\n\n${f.content}`),
      ...result.prompts.filter((p) => !p.locked).map((p) => `\n---\n${p.text}`),
    ];
    const blob = new Blob([parts.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `omek-${result.meta.product}-${result.meta.tool}.md`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const TABS: { id: Tab; label: string; Icon: typeof Copy }[] = [
    { id: "prompts", label: `פרומפטים (${result.prompts.length})`, Icon: ListOrdered },
    { id: "plan", label: "תוכנית עבודה", Icon: ClipboardList },
    { id: "files", label: `קבצים ל־${result.meta.toolLabel}`, Icon: FileCode2 },
    { id: "start", label: "איך מתחילים", Icon: PlayCircle },
  ];

  return (
    <section className="os-fade" dir="rtl">
      <div className="os-panel relative mb-5 overflow-clip rounded-[28px] p-5 sm:p-7">
        <div className="pointer-events-none absolute -top-24 right-10 h-56 w-96 rounded-full bg-[#ff7a45]/20 blur-[90px]" aria-hidden />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[12px] font-semibold text-[#ff9a6c] [font-family:var(--font-heebo),sans-serif]">
              {result.meta.preview ? "גרסת טעימה" : "החבילה מוכנה"}
            </p>
            <h2 className="os-title mt-1.5 text-[26px] font-extrabold [font-family:var(--font-heebo),sans-serif] sm:text-[34px]">
              {result.meta.productLabel} · {result.meta.toolLabel}
            </h2>
            <p className="mt-1.5 text-[13px] text-white/45 [font-family:var(--font-heebo),sans-serif]">
              {result.prompts.length} שלבים, {result.files.length} קבצים, {result.assets.length} חומרים מהכספת
            </p>
          </div>
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
            <button
              type="button"
              onClick={downloadAll}
              className="inline-flex whitespace-nowrap min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] px-3 sm:px-5 text-[14px] font-extrabold text-[#1a0e08] shadow-[0_14px_34px_-14px_rgba(255,122,69,0.95)] transition hover:brightness-110 sm:flex-none [font-family:var(--font-heebo),sans-serif]"
            >
              <Download className="size-4" /> הורדת הכול
            </button>
            <button
              type="button"
              onClick={onArchitect}
              className="inline-flex whitespace-nowrap min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl border border-[#ff7a45]/40 bg-[#ff7a45]/[0.08] px-3 sm:px-4 text-[13px] font-bold text-[#ffb08a] transition hover:bg-[#ff7a45]/[0.14] sm:flex-none [font-family:var(--font-heebo),sans-serif]"
            >
              <Sparkles className="size-4" /> לשפר עם האדריכל
            </button>
            <button
              type="button"
              onClick={onEdit}
              className="col-span-2 inline-flex whitespace-nowrap min-h-[46px] items-center justify-center rounded-xl border border-white/[0.12] bg-white/[0.03] px-3 sm:px-4 text-[13px] font-semibold text-white/65 transition hover:border-[#ff7a45]/35 hover:text-white [font-family:var(--font-heebo),sans-serif]"
            >
              עריכה
            </button>
          </div>
        </div>
      </div>

      <div className="-mx-1 mb-5 flex gap-2 overflow-x-auto px-1 pb-2 pt-1 scrollbar-none" role="tablist">
        {TABS.map(({ id, label: l, Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`inline-flex h-11 shrink-0 items-center gap-2 rounded-xl px-4 text-[13px] font-bold transition [font-family:var(--font-heebo),sans-serif] ${
              tab === id
                ? "bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] text-[#1a0e08] shadow-[0_10px_26px_-12px_rgba(255,122,69,0.95)]"
                : "border border-white/[0.1] bg-white/[0.03] text-white/55 hover:border-[#ff7a45]/35 hover:text-white"
            }`}
          >
            <Icon className="size-4" /> {l}
          </button>
        ))}
      </div>

      {tab === "prompts" && (
        <div className="space-y-3">
          {result.prompts.map((p) => (
            <PromptCard key={p.n} n={p.n} title={p.title} goal={p.goal} text={p.text} locked={Boolean(p.locked)} onCopy={(t) => void copy(t, `שלב ${p.n}`)} />
          ))}
          {lockedCount > 0 && result.upgradeTo && (
            <div className="pt-2">
              <UpgradeCard required={result.upgradeTo} title={`עוד ${lockedCount} שלבים והקבצים המלאים נפתחים במסלול מתקדם`} />
            </div>
          )}
        </div>
      )}

      {tab === "plan" && (
        <Doc title="תוכנית עבודה" text={result.plan} onCopy={() => void copy(result.plan, "התוכנית")} />
      )}

      {tab === "files" && (
        <div className="space-y-3">
          {result.files.map((f) => (
            <Doc key={f.filename} title={f.filename} note={f.note} text={f.content} mono onCopy={() => void copy(f.content, f.filename)} />
          ))}
        </div>
      )}

      {tab === "start" && (
        <div className="os-panel rounded-[24px] p-5 sm:p-6">
          <ol className="space-y-3">
            {result.howTo.map((h, i) => (
              <li key={h} className="flex items-start gap-3">
                <span className="os-num size-8 shrink-0 rounded-full font-mono text-[12px]" dir="ltr">{String(i + 1).padStart(2, "0")}</span>
                <p className="pt-1 text-[15px] leading-relaxed text-white/80 [font-family:var(--font-heebo),sans-serif]">{h}</p>
              </li>
            ))}
          </ol>
          {result.assets.length > 0 && (
            <div className="mt-6 border-t border-[#ff7a45]/12 pt-5">
              <p className="mb-2 text-[12px] font-semibold text-[#ff9a6c] [font-family:var(--font-heebo),sans-serif]">החומרים מהכספת שנכנסו לחבילה</p>
              <div className="flex flex-wrap gap-2">
                {result.assets.map((a) => (
                  <span key={a.id} className="inline-flex items-center gap-1 rounded-full border border-white/[0.1] bg-black/25 px-3 py-1.5 text-[12px] text-white/65 [font-family:var(--font-heebo),sans-serif]">
                    {a.locked && <Lock className="size-3 text-[#d4af7a]" />}
                    {a.title}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function PromptCard({
  n,
  title,
  goal,
  text,
  locked,
  onCopy,
}: {
  n: number;
  title: string;
  goal: string;
  text: string;
  locked: boolean;
  onCopy: (t: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  return (
    <article className={`academy-card overflow-hidden rounded-[22px] border bg-gradient-to-b from-[#16120f] to-[#0c0a09] ${locked ? "border-white/[0.06] opacity-80" : "border-white/[0.09]"}`}>
      <div className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
        <span className={`size-9 shrink-0 rounded-full font-mono text-[13px] ${locked ? "flex items-center justify-center border border-[#d4af7a]/30 bg-[#d4af7a]/[0.06] text-[#f0d9a8]" : "os-num"}`} dir="ltr">
          {locked ? <Lock className="size-4" /> : String(n).padStart(2, "0")}
        </span>
        <button type="button" disabled={locked} onClick={() => setOpen((v) => !v)} className="min-w-0 flex-1 text-right disabled:cursor-default">
          <p className="truncate text-[15px] font-extrabold text-white [font-family:var(--font-heebo),sans-serif] sm:text-[16px]">
            <span className="text-white/35">שלב {n} · </span>
            {title}
          </p>
          <p className="truncate text-[12px] text-white/45 [font-family:var(--font-heebo),sans-serif]">{goal}</p>
        </button>
        {!locked && (
          <>
            <button
              type="button"
              onClick={() => {
                onCopy(text);
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1500);
              }}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] px-3 text-[12px] font-extrabold text-[#1a0e08] transition hover:brightness-110 sm:px-4 sm:text-[13px] [font-family:var(--font-heebo),sans-serif]"
            >
              {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
              <span className="hidden sm:inline">{copied ? "הועתק" : "העתקה"}</span>
            </button>
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-white/[0.12] text-white/55 transition hover:text-white"
              aria-label={open ? "סגירה" : "הצגה"}
            >
              <ChevronDown className={`size-4 transition ${open ? "rotate-180" : ""}`} />
            </button>
          </>
        )}
      </div>
      {open && !locked && (
        <pre className="max-h-[56svh] overflow-auto whitespace-pre-wrap break-words border-t border-[#ff7a45]/12 bg-black/25 px-4 py-4 text-[13px] leading-[1.8] text-white/75 sm:px-5 [font-family:var(--font-heebo),ui-sans-serif,sans-serif]" dir="rtl">
          {text}
        </pre>
      )}
    </article>
  );
}

function Doc({ title, note, text, mono, onCopy }: { title: string; note?: string; text: string; mono?: boolean; onCopy: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <article className="os-panel overflow-hidden rounded-[22px]">
      <div className="flex flex-wrap items-center gap-3 border-b border-[#ff7a45]/12 px-4 py-3.5 sm:px-5">
        <FileCode2 className="size-5 shrink-0 text-[#ff9a6c]" />
        <div className="min-w-0 flex-1">
          <p className={`truncate text-[15px] font-bold text-white ${mono ? "font-mono text-[14px]" : "[font-family:var(--font-heebo),sans-serif]"}`} dir={mono ? "ltr" : "rtl"} style={mono ? { textAlign: "right" } : undefined}>
            {title}
          </p>
          {note && <p className="text-[12px] text-white/45 [font-family:var(--font-heebo),sans-serif]">{note}</p>}
        </div>
        <button
          type="button"
          onClick={onCopy}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] px-4 text-[13px] font-extrabold text-[#1a0e08] transition hover:brightness-110 [font-family:var(--font-heebo),sans-serif]"
        >
          <Copy className="size-4" /> העתקה
        </button>
      </div>
      <div className="relative">
        <pre
          dir="rtl"
          className={`whitespace-pre-wrap break-words px-4 py-4 text-[13px] leading-[1.8] text-white/75 sm:px-5 [font-family:var(--font-heebo),ui-sans-serif,sans-serif] ${open ? "max-h-[60svh] overflow-auto" : "max-h-[12rem] overflow-hidden"}`}
        >
          {text}
        </pre>
        {!open && <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#0c0a09] to-transparent" aria-hidden />}
      </div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-center gap-1.5 border-t border-[#ff7a45]/12 py-2.5 text-[12px] font-semibold text-white/55 transition hover:text-white [font-family:var(--font-heebo),sans-serif]"
      >
        <ChevronDown className={`size-4 transition ${open ? "rotate-180" : ""}`} />
        {open ? "צמצום" : "הצגה מלאה"}
      </button>
    </article>
  );
}
