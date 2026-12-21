"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  ClipboardCheck,
  Copy,
  Database,
  Film,
  MessagesSquare,
  Presentation,
  RotateCcw,
  Wand2,
} from "lucide-react";
import { authFetch } from "@/lib/auth-fetch";
import { FORGE_TOOLS, FORGE_TOOL_LABELS, type BusinessDetails, type ForgeTool } from "@/lib/omek/forge-tools";
import { getReadyToSellGate, scoreGate } from "@/lib/omek/ready-to-sell";
import type { ObjectionCard } from "@/lib/omek/studio";
import { PROJECT_TYPE_LABELS, tierAllows } from "@/lib/omek/taxonomy";
import { PROJECT_TYPES, type ProjectType } from "@/lib/omek/types";
import type { ClientAsset } from "./AssetCard";
import { AssetDrawer } from "./AssetDrawer";
import { BlueprintView, requestBlueprint, type Blueprint } from "./ForgeApp";
import { HeroSteps, OsHero, OsShell } from "./OsShell";
import { OsToast } from "./OsToast";
import { copyPlainText } from "./protected-copy";
import { ACCENTS } from "./theme";
import { UpgradeCard } from "./UpgradeCard";
import { LockedShowcase } from "./LockedShowcase";
import { useOsViewer } from "./useOsViewer";

const skin = ACCENTS.studio;

type Tab = "demo" | "gate" | "kit";

type Kit = { callScript: string; objections: ObjectionCard[]; reelsScript: string };

type CrmLead = BusinessDetails & { id: string; status?: string };

const EMPTY_BIZ: BusinessDetails = { name: "", field: "", city: "", phone: "", services: [], usp: "" };

/** Module 3 — demo, sales & content factory. */
export function StudioApp() {
  const viewer = useOsViewer();
  const [tab, setTab] = useState<Tab>("demo");
  const [toast, setToast] = useState<{ msg: string; tone: "ok" | "warn" } | null>(null);
  const showToast = useCallback((msg: string, tone: "ok" | "warn" = "ok") => setToast({ msg, tone }), []);
  const [biz, setBiz] = useState<BusinessDetails>(EMPTY_BIZ);

  const pro = tierAllows(viewer.tier, "pro");
  const course = tierAllows(viewer.tier, "course");

  return (
    <OsShell accent="studio" active="studio">
      <div className="min-w-0">
        <OsHero
          eyebrow="סטודיו · מאפיון ועד סגירה"
          title="מדמו ללקוח משלם"
          sub="מאפיון קצר או מליד ב־CRM לדמו מוכן: חבילת בנייה, בדיקת מוכן למכור לפני הזום, ותסריט שיחה, כרטיסי התנגדויות ורילס לפני ואחרי."
          side={
            <HeroSteps
              label="הדרך ללקוח משלם"
              items={[
                { title: "אפיון", hint: "פרטי העסק או ליד מה־CRM" },
                { title: "דמו", hint: "חבילת בנייה על העסק האמיתי" },
                { title: "בדיקה", hint: "שער מוכן למכור לפני הזום" },
                { title: "סגירה", hint: "תסריט, התנגדויות ורילס" },
              ]}
            />
          }
        />

        <div className="-mx-1 mb-8 flex gap-2 overflow-x-auto px-1 pb-2 pt-1 scrollbar-none" dir="rtl" role="tablist">
          {([
            ["demo", "דמו ללקוח", Wand2],
            ["gate", "שער מוכן למכור", ClipboardCheck],
            ["kit", "ערכת סגירה ושיווק", MessagesSquare],
          ] as const).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`inline-flex h-11 shrink-0 items-center gap-2 rounded-xl px-4 text-[14px] font-bold transition [font-family:var(--font-heebo),sans-serif] ${
                tab === id ? skin.solid : "border border-white/[0.1] bg-white/[0.03] text-white/55 hover:border-[#ff7a45]/35 hover:text-white"
              }`}
            >
              <Icon className="size-4" /> {label}
            </button>
          ))}
        </div>

        {tab === "gate" ? (
          course || !viewer.ready ? <GatePanel onToast={showToast} /> : <LockedShowcase required="course" title="שער מוכן למכור נפתח במסלול קורס" preview="gate" />
        ) : !viewer.ready ? (
          <div className="h-64 animate-pulse rounded-[24px] border border-white/[0.06] bg-gradient-to-b from-[#16120f] to-[#0c0a09]" />
        ) : !pro ? (
          <LockedShowcase required="pro" title="הסטודיו נפתח במסלול Pro" preview={tab === "kit" ? "kit" : "demo"} />
        ) : tab === "demo" ? (
          <DemoPanel biz={biz} setBiz={setBiz} isAdmin={viewer.features.admin} onToast={showToast} />
        ) : (
          <KitPanel biz={biz} setBiz={setBiz} onToast={showToast} />
        )}
      </div>
      <OsToast message={toast?.msg ?? null} tone={toast?.tone} onDone={() => setToast(null)} />
    </OsShell>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  dir = "rtl",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  dir?: "rtl" | "ltr";
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-[12px] font-semibold text-white/50 [font-family:var(--font-heebo),sans-serif]">{label}</span>
      <input
        value={value}
        dir={dir}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        maxLength={200}
        className={`w-full rounded-2xl border border-[#ff7a45]/25 bg-black/55 px-4 py-3 text-[16px] sm:text-[15px] text-white outline-none transition placeholder:text-white/25 ${skin.ring} [font-family:var(--font-heebo),sans-serif]`}
      />
    </label>
  );
}

function BusinessForm({ biz, setBiz }: { biz: BusinessDetails; setBiz: (b: BusinessDetails) => void }) {
  const set = (k: keyof BusinessDetails) => (v: string) =>
    setBiz({ ...biz, [k]: k === "services" ? v.split(/[,،]/).map((s) => s.trimStart()) : v });
  return (
    <div className="grid gap-3 sm:grid-cols-2" dir="rtl">
      <Field label="שם העסק" value={biz.name ?? ""} onChange={set("name")} placeholder="קליניקת לוטוס" />
      <Field label="תחום" value={biz.field ?? ""} onChange={set("field")} placeholder="אסתטיקה רפואית" />
      <Field label="עיר / אזור" value={biz.city ?? ""} onChange={set("city")} placeholder="טבריה" />
      <Field label="טלפון / וואטסאפ" value={biz.phone ?? ""} onChange={set("phone")} placeholder="050-0000000" dir="ltr" />
      <Field label="שירותים (מופרדים בפסיק)" value={(biz.services ?? []).join(", ")} onChange={set("services")} placeholder="בוטוקס, חומצה היאלורונית" />
      <Field label="מה מבדל אותם" value={biz.usp ?? ""} onChange={set("usp")} placeholder="רופאה מומחית, 15 שנות ניסיון" />
    </div>
  );
}

function cleanBiz(b: BusinessDetails): BusinessDetails {
  const out: BusinessDetails = {};
  for (const k of ["name", "field", "city", "phone", "usp"] as const) {
    const val = (b[k] ?? "").trim();
    if (val) out[k] = val;
  }
  const services = (b.services ?? []).map((s) => s.trim()).filter(Boolean);
  if (services.length) out.services = services;
  return out;
}

function DemoPanel({
  biz,
  setBiz,
  isAdmin,
  onToast,
}: {
  biz: BusinessDetails;
  setBiz: (b: BusinessDetails) => void;
  isAdmin: boolean;
  onToast: (m: string, t?: "ok" | "warn") => void;
}) {
  const [type, setType] = useState<ProjectType>("business_site");
  const [tool, setTool] = useState<ForgeTool>("cursor");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bp, setBp] = useState<Blueprint | null>(null);
  const [open, setOpen] = useState<ClientAsset | null>(null);
  const [locked, setLocked] = useState<ClientAsset | null>(null);
  const [crm, setCrm] = useState<{ loading: boolean; leads: CrmLead[]; error?: string } | null>(null);

  async function loadCrm() {
    setCrm({ loading: true, leads: [] });
    try {
      const res = await authFetch("/api/os/crm");
      const body = (await res.json()) as { ok: boolean; leads?: CrmLead[]; reason?: string };
      setCrm({ loading: false, leads: body.leads ?? [], error: body.ok ? undefined : body.reason || "שגיאה" });
    } catch {
      setCrm({ loading: false, leads: [], error: "החיבור נכשל" });
    }
  }

  async function build() {
    const b = cleanBiz(biz);
    if (!b.name || !b.field) {
      setError("צריך לפחות שם עסק ותחום");
      return;
    }
    setError(null);
    setBusy(true);
    const res = await requestBlueprint({
      type,
      tool,
      description: `דמו ל${PROJECT_TYPE_LABELS[type]} עבור ${b.name}, ${b.field}${b.city ? ` ב${b.city}` : ""}${b.services?.length ? `: ${b.services.join(", ")}` : ""}`,
      audience: b.city ? `לקוחות ${b.field} באזור ${b.city}` : undefined,
      style: "פרימיום, אמין, ממיר",
      business: b,
    });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    setBp(res.blueprint);
    window.setTimeout(() => document.getElementById("forge-result")?.scrollIntoView({ behavior: "smooth" }), 50);
  }

  return (
    <div dir="rtl">
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_330px]">
        <section className="os-panel rounded-[24px] p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#ff7a45]/12 pb-3">
            <h2 className="text-[20px] font-extrabold text-white [font-family:var(--font-heebo),sans-serif]">פרטי העסק</h2>
            {isAdmin && (
              <button
                type="button"
                onClick={() => void loadCrm()}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/[0.12] px-3.5 text-[12px] font-semibold text-white/70 hover:text-white [font-family:var(--font-heebo),sans-serif]"
              >
                <Database className="size-3.5" /> משיכה מה־CRM (קריאה בלבד)
              </button>
            )}
          </div>
          {crm && (
            <div className="mb-4 rounded-[16px] border border-white/[0.08] bg-gradient-to-b from-[#16120f] to-[#0c0a09] p-3">
              {crm.loading ? (
                <p className="text-[13px] text-white/45">טוען לידים…</p>
              ) : crm.error ? (
                <p className="text-[13px] text-[#ffb35c]">{crm.error}</p>
              ) : crm.leads.length === 0 ? (
                <p className="text-[13px] text-white/45">אין לידים בטבלה</p>
              ) : (
                <div className="flex max-h-56 flex-col gap-1.5 overflow-y-auto">
                  {crm.leads.map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => { setBiz({ ...EMPTY_BIZ, ...l }); setCrm(null); onToast("הליד נטען לטופס"); }}
                      className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-right text-[13px] text-white/75 hover:bg-white/[0.05]"
                    >
                      <span className="truncate font-semibold">{l.name || "ללא שם"}</span>
                      <span className="shrink-0 text-[11px] text-white/35">{[l.field, l.city, l.status].filter(Boolean).join(" · ")}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          <BusinessForm biz={biz} setBiz={setBiz} />
        </section>

        <aside className="space-y-4 xl:sticky xl:top-[140px] xl:self-start">
          <div className={`os-panel rounded-[24px] p-5`}>
            <p className="mb-2 text-[12px] font-semibold text-white/50 [font-family:var(--font-heebo),sans-serif]">סוג הדמו</p>
            <div className="grid grid-cols-3 gap-2">
              {(["landing_page", "business_site", "3d_site"] as ProjectType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setType(t)}
                  aria-pressed={type === t}
                  className={`h-11 rounded-xl text-[12px] font-bold [font-family:var(--font-heebo),sans-serif] ${
                    type === t ? "bg-[#ff7a45]/15 text-[#ffb35c] ring-1 ring-[#ff7a45]/40" : "border border-white/[0.08] text-white/55"
                  }`}
                >
                  {PROJECT_TYPE_LABELS[t]}
                </button>
              ))}
            </div>
            <p className="mb-2 mt-4 text-[12px] font-semibold text-white/50 [font-family:var(--font-heebo),sans-serif]">כלי יעד</p>
            <div className="grid grid-cols-3 gap-2">
              {FORGE_TOOLS.filter((t) => t !== "video_tool").map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTool(t)}
                  aria-pressed={tool === t}
                  className={`h-11 rounded-xl text-[12px] font-bold ${
                    tool === t ? "bg-[#ff7a45]/15 text-[#ffb35c] ring-1 ring-[#ff7a45]/40" : "border border-white/[0.08] text-white/55"
                  }`}
                >
                  {FORGE_TOOL_LABELS[t]}
                </button>
              ))}
            </div>
            {error && <p className="mt-4 text-[13px] text-[#ffb35c] [font-family:var(--font-heebo),sans-serif]">{error}</p>}
            <button
              type="button"
              disabled={busy}
              onClick={() => void build()}
              className={`mt-5 inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl text-[15px] font-extrabold disabled:opacity-60 ${skin.solid} [font-family:var(--font-heebo),sans-serif]`}
            >
              <Wand2 className={`size-4 ${busy ? "animate-pulse" : ""}`} />
              {busy ? "מרכיבים דמו…" : "חבילת בניית דמו"}
            </button>
          </div>
        </aside>
      </div>

      {bp && <BlueprintView blueprint={bp} accent="studio" onToast={onToast} onOpen={setOpen} onLocked={setLocked} />}
      {open && <AssetDrawer asset={open} accent="studio" onClose={() => setOpen(null)} onToast={onToast} onLocked={setLocked} />}
      {locked && (
        <div className="os-fade fixed inset-0 z-[85] flex items-end justify-center bg-[#070605]/80 backdrop-blur-md sm:items-center sm:p-4" onClick={() => setLocked(null)} role="dialog" aria-modal="true">
          <div className="w-full max-w-lg" onClick={(e) => e.stopPropagation()}><UpgradeCard required={locked.access} /></div>
        </div>
      )}
    </div>
  );
}

const GATE_KEY = (t: ProjectType) => `omek-gate-v1:${t}`;

function GatePanel({ onToast }: { onToast: (m: string, t?: "ok" | "warn") => void }) {
  const [type, setType] = useState<ProjectType>("landing_page");
  const gate = useMemo(() => getReadyToSellGate(type), [type]);
  const [checkedByType, setCheckedByType] = useState<Partial<Record<ProjectType, string[]>>>({});

  // Restore saved progress per project type (local to this browser).
  useEffect(() => {
    if (checkedByType[type]) return;
    let saved: string[] = [];
    try {
      saved = JSON.parse(localStorage.getItem(GATE_KEY(type)) || "[]") as string[];
    } catch {
      saved = [];
    }
    const id = window.setTimeout(() => setCheckedByType((p) => ({ ...p, [type]: saved })), 0);
    return () => window.clearTimeout(id);
  }, [type, checkedByType]);

  const checked = useMemo(() => new Set(checkedByType[type] ?? []), [checkedByType, type]);
  const result = scoreGate(gate, checked);

  function toggle(id: string) {
    const next = new Set(checked);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    const arr = [...next];
    setCheckedByType((p) => ({ ...p, [type]: arr }));
    try {
      localStorage.setItem(GATE_KEY(type), JSON.stringify(arr));
    } catch {
      /* ignore */
    }
  }

  async function copyFixes() {
    const text = [`# תיקונים לפני שמראים · ${PROJECT_TYPE_LABELS[type]}`, `ציון: ${result.score}%`, "", ...result.fixes.map((f) => `- [ ] ${f.critical ? "⚠ " : ""}${f.label} — ${f.how}`)].join("\n");
    const ok = await copyPlainText(text);
    onToast(ok ? "רשימת התיקונים הועתקה" : "הדפדפן חסם העתקה", ok ? "ok" : "warn");
  }

  const ring = 2 * Math.PI * 52;

  return (
    <div dir="rtl" className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_330px]">
      <div className="min-w-0">
        <div className="mb-5 flex flex-wrap gap-2">
          {PROJECT_TYPES.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setType(t)}
              aria-pressed={type === t}
              className={`h-9 rounded-full px-3.5 text-[12px] font-semibold transition [font-family:var(--font-heebo),sans-serif] ${
                type === t ? "bg-[#ff7a45] text-[#1a0e08]" : "border border-white/[0.1] text-white/55 hover:text-white"
              }`}
            >
              {PROJECT_TYPE_LABELS[t]}
            </button>
          ))}
        </div>
        <div className="space-y-5">
          {gate.sections.map((s) => (
            <section key={s.id} className="academy-card rounded-[22px] border border-white/[0.08] bg-gradient-to-b from-[#16120f] to-[#0c0a09] p-4 sm:p-5">
              <h3 className="mb-3 text-[16px] font-extrabold text-white [font-family:var(--font-heebo),sans-serif]">{s.title}</h3>
              <div className="space-y-2">
                {s.items.map((it) => {
                  const on = checked.has(it.id);
                  return (
                    <button
                      key={it.id}
                      type="button"
                      onClick={() => toggle(it.id)}
                      aria-pressed={on}
                      className={`flex w-full items-start gap-3 rounded-xl border px-3 py-2.5 text-right transition ${
                        on ? "border-[#ff7a45]/35 bg-[#ff7a45]/[0.07]" : "border-white/[0.06] hover:border-white/15"
                      }`}
                    >
                      <span className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border ${on ? "border-[#ff7a45] bg-[#ff7a45] text-[#1a0e08]" : "border-white/25"}`}>
                        {on && <Check className="size-3.5" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5 text-[14px] font-semibold text-white/85 [font-family:var(--font-heebo),sans-serif]">
                          {it.critical && <AlertTriangle className="size-3.5 shrink-0 text-[#ffb35c]" aria-label="קריטי" />}
                          {it.label}
                        </span>
                        <span className="mt-0.5 block text-[12px] text-white/40 [font-family:var(--font-heebo),sans-serif]">{it.how}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </div>

      <aside className="xl:sticky xl:top-[140px] xl:self-start">
        <div className={`os-panel rounded-[24px] p-5 text-center`}>
          <p className="text-[11px] font-semibold text-[#ff9a6c]/90 [font-family:var(--font-heebo),sans-serif]">מוכן למכור</p>
          <h3 className="mt-1 text-[17px] font-extrabold text-white [font-family:var(--font-heebo),sans-serif]">{gate.title}</h3>
          <div className="relative mx-auto mt-4 size-[132px]">
            <svg viewBox="0 0 120 120" className="size-full -rotate-90">
              <circle cx="60" cy="60" r="52" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="9" />
              <circle
                cx="60"
                cy="60"
                r="52"
                fill="none"
                stroke={result.passed ? "#ff7a45" : "#ff7a45"}
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={ring}
                strokeDashoffset={ring - (ring * result.score) / 100}
                style={{ transition: "stroke-dashoffset .5s var(--ease)" }}
              />
            </svg>
            <span className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-[34px] font-extrabold text-white [font-family:var(--font-heebo),sans-serif]">{result.score}</span>
              <span className="text-[11px] text-white/35 [font-family:var(--font-heebo),sans-serif]">מתוך 100</span>
            </span>
          </div>
          <p className={`mt-3 text-[14px] font-bold [font-family:var(--font-heebo),sans-serif] ${result.passed ? "text-[#ff7a45]" : "text-[#ffb35c]"}`}>
            {result.passed
              ? "מוכן למכור. אפשר לקבוע זום."
              : result.failedCritical.length
                ? `${result.failedCritical.length} סעיפים קריטיים פתוחים`
                : `עוד ${gate.passScore - result.score} נקודות למעבר`}
          </p>
          {result.fixes.length > 0 && (
            <div className="mt-4 text-right">
              <p className="mb-2 text-[12px] font-semibold text-white/45 [font-family:var(--font-heebo),sans-serif]">לתקן קודם</p>
              <ul className="space-y-1.5">
                {result.fixes.slice(0, 5).map((f) => (
                  <li key={f.id} className="flex items-start gap-1.5 text-[12px] text-white/65 [font-family:var(--font-heebo),sans-serif]">
                    <span className={`mt-1.5 size-1.5 shrink-0 rounded-full ${f.critical ? "bg-[#ffb35c]" : "bg-white/30"}`} />
                    {f.label}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="mt-5 flex gap-2">
            <button type="button" onClick={() => void copyFixes()} className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl text-[13px] font-bold ${skin.solid} [font-family:var(--font-heebo),sans-serif]`}>
              <Copy className="size-4" /> העתקת תיקונים
            </button>
            <button
              type="button"
              onClick={() => { setCheckedByType((p) => ({ ...p, [type]: [] })); try { localStorage.removeItem(GATE_KEY(type)); } catch { /* ignore */ } }}
              className="inline-flex size-[44px] items-center justify-center rounded-xl border border-white/[0.12] text-white/55 hover:text-white"
              aria-label="איפוס"
            >
              <RotateCcw className="size-4" />
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}

function KitPanel({
  biz,
  setBiz,
  onToast,
}: {
  biz: BusinessDetails;
  setBiz: (b: BusinessDetails) => void;
  onToast: (m: string, t?: "ok" | "warn") => void;
}) {
  const [kit, setKit] = useState<Kit | null>(null);
  const [busy, setBusy] = useState(false);
  const [flipped, setFlipped] = useState<string | null>(null);

  async function generate() {
    setBusy(true);
    try {
      const res = await authFetch("/api/os/studio", { method: "POST", body: JSON.stringify({ business: cleanBiz(biz) }) });
      if (!res.ok) throw new Error(String(res.status));
      setKit((await res.json()) as Kit);
    } catch {
      onToast("לא הצלחנו ליצור ערכה", "warn");
    } finally {
      setBusy(false);
    }
  }

  async function copy(text: string) {
    const ok = await copyPlainText(text);
    onToast(ok ? "הועתק ללוח" : "הדפדפן חסם העתקה", ok ? "ok" : "warn");
  }

  return (
    <div dir="rtl">
      <section className="os-panel rounded-[24px] p-4 sm:p-5">
        <BusinessForm biz={biz} setBiz={setBiz} />
        <button
          type="button"
          disabled={busy}
          onClick={() => void generate()}
          className={`mt-5 inline-flex min-h-[48px] items-center gap-2 rounded-xl px-6 text-[15px] font-extrabold disabled:opacity-60 ${skin.solid} [font-family:var(--font-heebo),sans-serif]`}
        >
          <Presentation className="size-4" /> {busy ? "יוצרים…" : "יצירת ערכת סגירה"}
        </button>
      </section>

      {kit && (
        <div className="mt-10 space-y-10">
          <ScriptBlock title="תסריט שיחה" Icon={MessagesSquare} text={kit.callScript} onCopy={copy} />

          <section>
            <h3 className="mb-4 text-[20px] font-extrabold text-white [font-family:var(--font-heebo),sans-serif]">כרטיסי התנגדויות</h3>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {kit.objections.map((o) => {
                const on = flipped === o.id;
                return (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => setFlipped(on ? null : o.id)}
                    className={`academy-card os-card min-h-[190px] rounded-[22px] border p-5 text-right transition ${on ? "border-[#ff7a45]/45 bg-[#140c08]" : "border-white/[0.09] bg-gradient-to-b from-[#16120f] to-[#0c0a09]"}`}
                  >
                    <p className="text-[11px] font-semibold text-[#ff7a45]/80 [font-family:var(--font-heebo),sans-serif]">{on ? "התשובה" : "הלקוח אומר"}</p>
                    {!on ? (
                      <>
                        <p className="mt-2 text-[20px] font-extrabold text-white [font-family:var(--font-heebo),sans-serif]">״{o.objection}״</p>
                        <p className="mt-3 text-[13px] text-white/45 [font-family:var(--font-heebo),sans-serif]">{o.listen}</p>
                      </>
                    ) : (
                      <>
                        <p className="mt-2 text-[14px] leading-relaxed text-white/80 [font-family:var(--font-heebo),sans-serif]">{o.answer}</p>
                        <p className="mt-3 text-[13px] font-semibold text-[#ffb35c] [font-family:var(--font-heebo),sans-serif]">שאלה חוזרת: {o.question}</p>
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          <ScriptBlock title="תסריט רילס לפני/אחרי" Icon={Film} text={kit.reelsScript} onCopy={copy} />
        </div>
      )}
    </div>
  );
}

function ScriptBlock({
  title,
  Icon,
  text,
  onCopy,
}: {
  title: string;
  Icon: typeof Film;
  text: string;
  onCopy: (t: string) => void;
}) {
  return (
    <section>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-[20px] font-extrabold text-white [font-family:var(--font-heebo),sans-serif]">
          <Icon className="size-5 text-[#ff7a45]" /> {title}
        </h3>
        <button type="button" onClick={() => onCopy(text)} className={`inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-[13px] font-bold ${skin.solid}`}>
          <Copy className="size-3.5" /> העתקה
        </button>
      </div>
      <pre className="max-h-[50vh] overflow-auto whitespace-pre-wrap break-words rounded-[20px] border border-white/[0.08] bg-gradient-to-b from-[#16120f] to-[#0c0a09] p-5 text-[13px] leading-relaxed text-white/75 [font-family:var(--font-heebo),ui-sans-serif,sans-serif]">
        {text}
      </pre>
    </section>
  );
}
