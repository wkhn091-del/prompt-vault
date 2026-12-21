"use client";

import { useCallback, useMemo, useState } from "react";
import {
  Bot,
  Box,
  Briefcase,
  Check,
  ClipboardCheck,
  Copy,
  FileCode2,
  Film,
  Gamepad2,
  Hammer,
  Lock,
  Map as MapIcon,
  MonitorSmartphone,
  PanelsTopLeft,
  Rocket,
  Smartphone,
  Sparkles,
  Wand2,
} from "lucide-react";
import { authFetch } from "@/lib/auth-fetch";
import { FORGE_TOOLS, FORGE_TOOL_LABELS, type ForgeTool } from "@/lib/omek/forge-tools";
import { PROJECT_TYPE_LABELS } from "@/lib/omek/taxonomy";
import { PROJECT_TYPES, type ProjectType } from "@/lib/omek/types";
import { AssetCard, type ClientAsset } from "./AssetCard";
import { AssetDrawer } from "./AssetDrawer";
import { HeroSteps, OsHero, OsShell } from "./OsShell";
import { OsToast } from "./OsToast";
import { copyPlainText } from "./protected-copy";
import { ACCENTS } from "./theme";
import { UpgradeCard } from "./UpgradeCard";
import { ForgeAssistant } from "./ForgeAssistant";
import { useOsViewer } from "./useOsViewer";

const skin = ACCENTS.forge;

const TYPE_ICON: Record<ProjectType, typeof Box> = {
  landing_page: PanelsTopLeft,
  business_site: Briefcase,
  "3d_site": Box,
  game: Gamepad2,
  app: Smartphone,
  agent_bot: Bot,
  video_reels: Film,
  sales: Rocket,
};

/** The 7 build choices from the spec (+ sales kits used by /studio). */
const BUILD_TYPES: ProjectType[] = PROJECT_TYPES.filter((t) => t !== "sales");

const STYLE_CHIPS = ["יוקרתי", "מינימליסטי", "חם ומשפחתי", "נועז", "טכנולוגי", "אמנותי", "ריאליסטי", "קולנועי"];

export type Blueprint = {
  meta: { type: ProjectType; typeLabel: string; tool: ForgeTool; toolLabel: string; preview: boolean; generatedAt: string };
  assets: ClientAsset[];
  videos: ClientAsset[];
  tabs: { prompt: string; rules: { filename: string; content: string }; roadmap: string; qa: string; skill?: { filename: string; content: string } };
};

export type ForgeRequest = {
  type: ProjectType;
  description: string;
  audience?: string;
  style?: string;
  tool: ForgeTool;
  business?: Record<string, string | string[] | undefined>;
};

/** Ready-made scenarios — also the three end-to-end checks of the spec. */
const PRESETS: { label: string; req: Omit<ForgeRequest, "tool"> & { tool: ForgeTool } }[] = [
  {
    label: "דף נחיתה לקליניקה",
    req: {
      type: "landing_page",
      description: "דף נחיתה לקליניקה לאסתטיקה רפואית, קביעת תור בוואטסאפ",
      audience: "נשים 28–55 באזור המרכז",
      style: "יוקרתי, נקי, חם",
      tool: "cursor",
    },
  },
  {
    label: "משחק מובייל",
    req: {
      type: "game",
      description: "משחק מרוצים למובייל בווב עם שליטת מגע, מסלולים וחנות רכבים",
      audience: "נוער 12–20",
      style: "ריאליסטי",
      tool: "claude_code",
    },
  },
  {
    label: "רילס שיווקי",
    req: {
      type: "video_reels",
      description: "רילס לפני/אחרי שמציג אתר חדש למספרה ומביא פניות",
      audience: "בעלי עסקים קטנים",
      style: "דינמי, קולנועי",
      tool: "video_tool",
    },
  },
];

export async function requestBlueprint(req: ForgeRequest): Promise<
  { ok: true; blueprint: Blueprint } | { ok: false; status: number; error: string }
> {
  try {
    const res = await authFetch("/api/os/forge", { method: "POST", body: JSON.stringify(req) });
    const body = (await res.json().catch(() => ({}))) as Blueprint & { error?: string };
    if (!res.ok) return { ok: false, status: res.status, error: body.error || "שגיאה" };
    return { ok: true, blueprint: body };
  } catch {
    return { ok: false, status: 0, error: "אין חיבור" };
  }
}

/** Module 2 — the 30-second prompt architect. */
export function ForgeApp() {
  const viewer = useOsViewer();
  const [mode, setMode] = useState<"ai" | "quick">("ai");
  const [type, setType] = useState<ProjectType>("landing_page");
  const [description, setDescription] = useState("");
  const [audience, setAudience] = useState("");
  const [styles, setStyles] = useState<string[]>([]);
  const [tool, setTool] = useState<ForgeTool>("cursor");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [blueprint, setBlueprint] = useState<Blueprint | null>(null);
  const [upgrade, setUpgrade] = useState(false);
  const [open, setOpen] = useState<ClientAsset | null>(null);
  const [locked, setLocked] = useState<ClientAsset | null>(null);
  const [toast, setToast] = useState<{ msg: string; tone: "ok" | "warn" } | null>(null);

  const allowed = useMemo(() => new Set(viewer.features.forgeTypes), [viewer.features.forgeTypes]);
  const showToast = useCallback((msg: string, tone: "ok" | "warn" = "ok") => setToast({ msg, tone }), []);

  function applyPreset(p: (typeof PRESETS)[number]) {
    setMode("quick");
    setType(p.req.type);
    setDescription(p.req.description);
    setAudience(p.req.audience ?? "");
    setStyles((p.req.style ?? "").split(/,\s*/).filter(Boolean));
    setTool(p.req.tool);
    setBlueprint(null);
    setUpgrade(false);
  }

  async function forge() {
    setError(null);
    setUpgrade(false);
    if (viewer.ready && !allowed.has(type)) {
      setUpgrade(true);
      return;
    }
    if (description.trim().length < 4) {
      setError("כתבו משפט אחד על מה בונים");
      return;
    }
    setBusy(true);
    const res = await requestBlueprint({
      type,
      description: description.trim(),
      audience: audience.trim() || undefined,
      style: styles.join(", ") || undefined,
      tool,
    });
    setBusy(false);
    if (!res.ok) {
      if (res.status === 403) setUpgrade(true);
      else setError(res.status === 401 ? "צריך להתחבר כדי להרכיב חבילה" : res.error);
      return;
    }
    setBlueprint(res.blueprint);
    window.setTimeout(() => document.getElementById("forge-result")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }

  return (
    <OsShell accent="forge" active="forge">
      <div className="min-w-0">
        <OsHero
          eyebrow="המפעל · ארכיטקט פרומפטים"
          title="מרעיון לחבילת בנייה"
          sub="מספרים לאדריכל מה רוצים לבנות והוא בונה איתכם את הפורמט הכי חזק שיש, או מרכיבים בלחיצה חבילה מלאה מהכספת: פרומפט־על, קובץ חוקים, סקיל, מפת שלבים ושער מוכן למכור."
          side={
            <HeroSteps
              label="בכל חבילה"
              items={[
                { title: "פרומפט־על", hint: "עם כיוון עיצובי והגדרת סיום" },
                { title: "קובץ חוקים", hint: "CLAUDE.md, ‎.cursorrules או AGENTS.md" },
                { title: "סקיל לפרויקט", hint: "SKILL.md או חוק Cursor" },
                { title: "מפת שלבים", hint: "מאפיון ועד בדיקה" },
                { title: "שער מוכן למכור", hint: "הסעיפים הקריטיים לפני מסירה" },
              ]}
            />
          }
        >
          <p className="mt-6 text-[11px] font-semibold text-[#ff9a6c]/90 [font-family:var(--font-heebo),sans-serif]">התחלה מהירה</p>
          <div className="mt-2 -mx-1 flex flex-nowrap gap-2 overflow-x-auto px-1 pb-1 scrollbar-none sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => applyPreset(p)}
                className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-[#ff7a45]/20 bg-[#ff7a45]/[0.05] px-4 text-[12px] font-semibold text-white/75 transition hover:border-[#ff7a45]/45 hover:bg-[#ff7a45]/10 hover:text-white [font-family:var(--font-heebo),sans-serif]"
              >
                <Sparkles className="size-3.5 text-[#ff9a6c]" /> {p.label}
              </button>
            ))}
          </div>
        </OsHero>

        <div className="mb-7 inline-flex w-full rounded-2xl border border-white/[0.08] bg-black/40 p-1 sm:w-auto" role="tablist" dir="rtl">
          {([
            ["ai", "האדריכל: שיחה עם AI", "האדריכל AI", Sparkles],
            ["quick", "בנייה מהירה מהכספת", "בנייה מהירה", Hammer],
          ] as const).map(([id, label, short, Icon]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={mode === id}
              onClick={() => setMode(id)}
              className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl px-4 text-[13px] font-bold transition sm:flex-none sm:text-[14px] [font-family:var(--font-heebo),sans-serif] ${
                mode === id
                  ? "bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] text-[#1a0e08] shadow-[0_10px_26px_-12px_rgba(255,122,69,0.95)]"
                  : "text-white/55 hover:text-white"
              }`}
            >
              <Icon className="size-4 shrink-0" />
              <span className="sm:hidden">{short}</span>
              <span className="hidden sm:inline">{label}</span>
            </button>
          ))}
        </div>

        {mode === "ai" ? (
          <ForgeAssistant projectType={type} tool={FORGE_TOOL_LABELS[tool]} />
        ) : (
        <>
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]" dir="rtl">
          <div className="min-w-0 space-y-6">
            <Step n="01" title="מה בונים">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {BUILD_TYPES.map((t) => {
                  const Icon = TYPE_ICON[t];
                  const on = type === t;
                  const isLocked = viewer.ready && !allowed.has(t);
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => { setType(t); setUpgrade(false); }}
                      aria-pressed={on}
                      className={`relative flex min-h-[92px] flex-col items-start justify-between rounded-2xl border p-3.5 text-right transition duration-300 ${
                        on
                          ? "border-[#ff7a45]/60 bg-gradient-to-b from-[#ff7a45]/[0.16] to-[#ff7a45]/[0.04] shadow-[0_14px_34px_-18px_rgba(255,122,69,0.9),inset_0_1px_0_rgba(255,179,92,0.18)]"
                          : "border-white/[0.08] bg-gradient-to-b from-[#16120f] to-[#0c0a09] hover:-translate-y-0.5 hover:border-[#ff7a45]/35"
                      }`}
                    >
                      <span className="flex w-full items-center justify-between">
                        <Icon className={`size-5 transition ${on ? "text-[#ffb08a]" : "text-white/40"}`} aria-hidden />
                        {isLocked && <Lock className="size-3.5 text-[#d4af7a]/70" aria-label="נעול" />}
                      </span>
                      <span>
                        <span className={`block text-[14px] font-bold [font-family:var(--font-heebo),sans-serif] ${on ? "text-white" : "text-white/75"}`}>
                          {PROJECT_TYPE_LABELS[t]}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </Step>

            <Step n="02" title="תיאור קצר">
              <label className="block">
                <span className="mb-1.5 block text-[12px] font-semibold text-white/50 [font-family:var(--font-heebo),sans-serif]">משפט אחד על הפרויקט</span>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={2}
                  maxLength={600}
                  placeholder="לדוגמה: דף נחיתה לקליניקה לאסתטיקה עם קביעת תור בוואטסאפ"
                  className={`resize-none w-full rounded-2xl border border-[#ff7a45]/25 bg-black/55 px-4 py-3 text-[16px] text-white outline-none transition placeholder:text-white/25 shadow-[inset_0_1px_0_rgba(255,179,92,0.06)] ${skin.ring} [font-family:var(--font-heebo),sans-serif] sm:text-[15px]`}
                />
              </label>
              <label className="mt-3 block">
                <span className="mb-1.5 block text-[12px] font-semibold text-white/50 [font-family:var(--font-heebo),sans-serif]">קהל יעד</span>
                <input
                  value={audience}
                  onChange={(e) => setAudience(e.target.value)}
                  maxLength={200}
                  placeholder="מי הלקוח / השחקן / הצופה"
                  className={`w-full rounded-2xl border border-[#ff7a45]/25 bg-black/55 px-4 py-3 text-[16px] text-white outline-none transition placeholder:text-white/25 shadow-[inset_0_1px_0_rgba(255,179,92,0.06)] ${skin.ring} [font-family:var(--font-heebo),sans-serif] sm:text-[15px]`}
                />
              </label>
              <div className="mt-3">
                <span className="mb-1.5 block text-[12px] font-semibold text-white/50 [font-family:var(--font-heebo),sans-serif]">סגנון עיצובי</span>
                <div className="-mx-1 flex flex-nowrap gap-2 overflow-x-auto px-1 pb-1 scrollbar-none sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
                  {STYLE_CHIPS.map((s) => {
                    const on = styles.includes(s);
                    return (
                      <button
                        key={s}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setStyles((prev) => (on ? prev.filter((x) => x !== s) : [...prev, s].slice(0, 4)))}
                        className={`h-9 shrink-0 rounded-full px-3.5 text-[12px] font-semibold transition [font-family:var(--font-heebo),sans-serif] ${
                          on ? "bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] text-[#1a0e08] shadow-[0_8px_24px_-12px_rgba(255,122,69,0.85)]" : "border border-white/[0.1] bg-white/[0.03] text-white/55 hover:text-white"
                        }`}
                      >
                        {s}
                      </button>
                    );
                  })}
                </div>
              </div>
            </Step>

            <Step n="03" title="כלי יעד">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {FORGE_TOOLS.map((t) => {
                  const on = tool === t;
                  return (
                    <button
                      key={t}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setTool(t)}
                      className={`flex h-12 items-center justify-center gap-2 rounded-xl border px-2 text-[13px] font-bold transition ${
                        on
                          ? "border-[#ff7a45]/60 bg-gradient-to-b from-[#ff7a45]/[0.16] to-[#ff7a45]/[0.04] text-white shadow-[inset_0_1px_0_rgba(255,179,92,0.18)]"
                          : "border-white/[0.08] bg-gradient-to-b from-[#16120f] to-[#0c0a09] text-white/60 hover:border-[#ff7a45]/35 hover:text-white"
                      }`}
                    >
                      {t === "video_tool" ? <Film className="size-4" /> : <MonitorSmartphone className="size-4" />}
                      <span className="[font-family:var(--font-heebo),sans-serif]">{FORGE_TOOL_LABELS[t]}</span>
                    </button>
                  );
                })}
              </div>
            </Step>
          </div>

          <aside className="xl:sticky xl:top-[140px] xl:self-start">
            <div className="os-panel relative overflow-hidden rounded-[24px] p-5 backdrop-blur">
              <div className="pointer-events-none absolute -top-16 left-1/2 h-32 w-56 -translate-x-1/2 rounded-full bg-[#ff7a45]/20 blur-3xl" aria-hidden />
              <p className="relative text-[11px] font-semibold text-[#ff9a6c]/90 [font-family:var(--font-heebo),sans-serif]">מה תקבלו</p>
              <h2 className="relative mt-2 text-[21px] font-extrabold leading-snug text-white [font-family:var(--font-heebo),sans-serif]">
                {PROJECT_TYPE_LABELS[type]} · {FORGE_TOOL_LABELS[tool]}
              </h2>
              <ul className="mt-4 space-y-2 text-[13px] text-white/55 [font-family:var(--font-heebo),sans-serif]">
                {["פרומפט־על עם בדיקה עצמית", "קובץ חוקים לפרויקט", "מפת שלבים, מאפיון ועד בדיקה", "שער מוכן למכור"].map((x) => (
                  <li key={x} className="flex items-center gap-2.5">
                    <span className="os-num size-5 shrink-0 rounded-full"><Check className="size-3" /></span> {x}
                  </li>
                ))}
              </ul>
              {error && <p className="mt-4 rounded-xl bg-[#ff7a45]/10 px-3 py-2 text-[13px] text-[#ffb35c] [font-family:var(--font-heebo),sans-serif]">{error}</p>}
              <button
                type="button"
                disabled={busy}
                onClick={() => void forge()}
                className={`relative mt-5 inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl text-[15px] font-extrabold transition disabled:opacity-60 ${skin.solid} [font-family:var(--font-heebo),sans-serif]`}
              >
                <Hammer className={`size-4 ${busy ? "animate-pulse" : ""}`} />
                {busy ? "מרכיבים…" : "הרכבת חבילה"}
              </button>
              {viewer.features.forgePreviewOnly && viewer.ready && (
                <p className="mt-3 text-center text-[11px] text-white/35 [font-family:var(--font-heebo),sans-serif]">
                  במסלול החינמי מקבלים גרסת טעימה
                </p>
              )}
            </div>
            {upgrade && (
              <div className="mt-4">
                <UpgradeCard required="pro" title={`${PROJECT_TYPE_LABELS[type]} במפעל נפתח ב־Pro`} />
              </div>
            )}
          </aside>
        </div>

        {blueprint && (
          <BlueprintView
            blueprint={blueprint}
            onToast={showToast}
            onOpen={setOpen}
            onLocked={setLocked}
          />
        )}
        </>
        )}
      </div>

      {open && <AssetDrawer asset={open} accent="forge" onClose={() => setOpen(null)} onToast={showToast} onLocked={setLocked} />}
      {locked && (
        <div className="os-fade fixed inset-0 z-[85] flex items-end justify-center bg-[#070605]/80 backdrop-blur-md sm:items-center sm:p-4" onClick={() => setLocked(null)} role="dialog" aria-modal="true">
          <div className="w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
            <UpgradeCard required={locked.access} />
          </div>
        </div>
      )}
      <OsToast message={toast?.msg ?? null} tone={toast?.tone} onDone={() => setToast(null)} />
    </OsShell>
  );
}

function Step({ n, title, children }: { n: string; title: string; children: React.ReactNode }) {
  return (
    <section className="os-panel rounded-[24px] p-4 sm:p-6">
      <div className="mb-4 flex items-center gap-3 border-b border-[#ff7a45]/12 pb-3.5">
        <span className="os-num size-8 shrink-0 rounded-full font-mono text-[12px]" dir="ltr">{n}</span>
        <h2 className="text-[19px] font-extrabold tracking-tight text-white [font-family:var(--font-heebo),sans-serif] sm:text-[22px]">{title}</h2>
      </div>
      {children}
    </section>
  );
}

type TabId = "prompt" | "rules" | "skill" | "roadmap" | "qa";

/** Splits the super-prompt so the protected vault appendix is never shown on screen. */
function splitPrompt(prompt: string): { visible: string; hiddenChars: number } {
  const marker = "\n## נספח:";
  const i = prompt.indexOf(marker);
  if (i < 0) return { visible: prompt, hiddenChars: 0 };
  return { visible: prompt.slice(0, i), hiddenChars: prompt.length - i };
}

export function BlueprintView({
  blueprint,
  onToast,
  onOpen,
  onLocked,
  accent = "forge",
}: {
  blueprint: Blueprint;
  onToast: (m: string, t?: "ok" | "warn") => void;
  onOpen: (a: ClientAsset) => void;
  onLocked: (a: ClientAsset) => void;
  accent?: "forge" | "studio";
}) {
  const tabSkin = ACCENTS[accent];
  const [tab, setTab] = useState<TabId>("prompt");
  const [copied, setCopied] = useState<TabId | null>(null);
  const { visible, hiddenChars } = splitPrompt(blueprint.tabs.prompt);

  const TABS: { id: TabId; label: string; Icon: typeof Copy; text: string }[] = [
    { id: "prompt", label: "פרומפט־על", Icon: Sparkles, text: blueprint.tabs.prompt },
    { id: "rules", label: blueprint.tabs.rules.filename, Icon: FileCode2, text: blueprint.tabs.rules.content },
    ...(blueprint.tabs.skill
      ? [{ id: "skill" as const, label: "סקיל לפרויקט", Icon: Wand2, text: blueprint.tabs.skill.content }]
      : []),
    { id: "roadmap", label: "מפת שלבים", Icon: MapIcon, text: blueprint.tabs.roadmap },
    { id: "qa", label: "מוכן למכור", Icon: ClipboardCheck, text: blueprint.tabs.qa },
  ];
  const current = TABS.find((t) => t.id === tab)!;

  async function copy(id: TabId, text: string) {
    const ok = await copyPlainText(text);
    if (!ok) return onToast("הדפדפן חסם העתקה", "warn");
    setCopied(id);
    onToast("הועתק ללוח");
    window.setTimeout(() => setCopied(null), 1600);
  }

  return (
    <section id="forge-result" className="os-fade mt-14 scroll-mt-32" dir="rtl">
      <div className={`mb-4 flex flex-wrap items-end justify-between gap-3 border-b ${tabSkin.borderSoft} pb-3`}>
        <div>
          <p className="text-[12px] font-semibold text-[#ff9a6c] [font-family:var(--font-heebo),sans-serif]">
            {blueprint.meta.preview ? "גרסת טעימה" : "החבילה מוכנה"}
          </p>
          <h2 className="os-title mt-1.5 text-[24px] font-extrabold [font-family:var(--font-heebo),sans-serif] sm:text-[32px]">
            חבילת בנייה · {blueprint.meta.typeLabel} · {blueprint.meta.toolLabel}
          </h2>
        </div>
        <span className="text-[12px] text-white/35 [font-family:var(--font-heebo),sans-serif]">{blueprint.assets.length} חומרים מהכספת</span>
      </div>

      <div className="os-panel overflow-hidden rounded-[24px]">
        <div className="flex gap-1 overflow-x-auto border-b border-[#ff7a45]/12 bg-black/25 p-2 scrollbar-none">
          {TABS.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              aria-pressed={tab === id}
              className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-[13px] font-bold transition [font-family:var(--font-heebo),sans-serif] ${
                tab === id
                  ? "bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] text-[#1a0e08] shadow-[0_8px_22px_-12px_rgba(255,122,69,0.9)]"
                  : "text-white/50 hover:bg-white/[0.04] hover:text-white"
              }`}
            >
              <Icon className="size-3.5" />
              <span className={id === "rules" ? "font-mono text-[12px]" : ""}>{label}</span>
            </button>
          ))}
        </div>
        <div className="relative">
          <pre
            className="max-h-[56vh] overflow-auto whitespace-pre-wrap break-words px-4 py-5 text-[13px] leading-[1.8] text-white/75 sm:px-6 [font-family:var(--font-heebo),ui-sans-serif,sans-serif]"
            dir="rtl"
          >
            {tab === "prompt" ? visible : current.text}
          </pre>
          {tab === "prompt" && hiddenChars > 0 && (
            <div className="mx-5 mb-5 flex items-center gap-2 rounded-2xl border border-[#d4af7a]/25 bg-[#d4af7a]/[0.06] px-4 py-3 text-[13px] text-[#f0d9a8]/85 [font-family:var(--font-heebo),sans-serif]">
              <Lock className="size-4 shrink-0" />
              נספח מוגן: הטקסט המלא של {blueprint.assets.length} החומרים ({Math.round(hiddenChars / 1000)}K תווים) נכנס להעתקה ולא מוצג על המסך.
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-2 border-t border-[#ff7a45]/12 bg-black/25 p-3">
          <button
            type="button"
            onClick={() => void copy(tab, current.text)}
            className={`inline-flex min-h-[48px] min-w-0 flex-1 items-center justify-center gap-2 rounded-xl px-3 text-[14px] font-extrabold transition ${tabSkin.solid} [font-family:var(--font-heebo),sans-serif]`}
          >
            {copied === tab ? <Check className="size-4" /> : <Copy className="size-4" />}
            {copied === tab ? "הועתק" : `העתקת ${current.label}`}
          </button>
          <button
            type="button"
            onClick={() => void copy(tab, TABS.map((t) => (t.id === "rules" ? `# ${t.label}\n\n${t.text}` : t.id === "skill" && blueprint.tabs.skill ? `# ${blueprint.tabs.skill.filename}\n\n${t.text}` : t.text)).join("\n\n---\n\n"))}
            className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-white/[0.12] bg-white/[0.03] px-4 text-[13px] font-semibold text-white/70 transition hover:border-[#ff7a45]/35 hover:text-white [font-family:var(--font-heebo),sans-serif]"
          >
            הכול בבת אחת
          </button>
        </div>
      </div>

      {blueprint.videos.length > 0 && (
        <div className="mt-8">
          <h3 className="mb-3 flex items-center gap-2 text-[18px] font-extrabold text-white [font-family:var(--font-heebo),sans-serif]"><span className="h-px w-5 bg-[#ff7a45]/60" aria-hidden />שיעורים שכדאי לראות קודם</h3>
          <div className="grid gap-3 md:grid-cols-2">
            {blueprint.videos.map((v) => (
              <AssetCard key={v.id} asset={v} accent={accent} onOpen={onOpen} onToast={onToast} onLocked={onLocked} />
            ))}
          </div>
        </div>
      )}

      <div className="mt-8">
        <h3 className="mb-3 flex items-center gap-2 text-[18px] font-extrabold text-white [font-family:var(--font-heebo),sans-serif]"><span className="h-px w-5 bg-[#ff7a45]/60" aria-hidden />החומרים שנבחרו מהכספת</h3>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {blueprint.assets.map((a) => (
            <AssetCard key={a.id} asset={a} accent={accent} onOpen={onOpen} onToast={onToast} onLocked={onLocked} />
          ))}
        </div>
      </div>
    </section>
  );
}
