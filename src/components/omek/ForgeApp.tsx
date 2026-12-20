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
} from "lucide-react";
import { authFetch } from "@/lib/auth-fetch";
import { FORGE_TOOLS, FORGE_TOOL_LABELS, type ForgeTool } from "@/lib/omek/forge-tools";
import { PROJECT_TYPE_EN, PROJECT_TYPE_LABELS } from "@/lib/omek/taxonomy";
import { PROJECT_TYPES, type ProjectType } from "@/lib/omek/types";
import { AssetCard, type ClientAsset } from "./AssetCard";
import { AssetDrawer } from "./AssetDrawer";
import { OsHero, OsShell } from "./OsShell";
import { OsToast } from "./OsToast";
import { copyPlainText } from "./protected-copy";
import { ACCENTS } from "./theme";
import { UpgradeCard } from "./UpgradeCard";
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
  tabs: { prompt: string; rules: { filename: string; content: string }; roadmap: string; qa: string };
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
      <div className="mx-auto max-w-[1400px] px-4 pb-28 pt-8 sm:px-6 lg:px-10 lg:pt-12">
        <OsHero accent="forge" eyebrow="Omek OS · Prompt architect" title="המפעל" sub="30 SECONDS TO A BUILD KIT">
          <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-white/55 [font-family:var(--font-heebo),sans-serif]">
            בוחרים מה בונים, כותבים משפט אחד, ומקבלים חבילת בנייה שלמה: פרומפט־על, קובץ חוקים, מפת שלבים ושער &quot;מוכן למכור&quot;, עם 5–8 החומרים המדויקים מהכספת.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => applyPreset(p)}
                className={`inline-flex h-9 items-center gap-1.5 rounded-full border ${skin.borderSoft} bg-black/40 px-3.5 text-[12px] font-semibold text-white/70 transition hover:text-[#c8f542] hover:border-[#c8f542]/40 [font-family:var(--font-heebo),sans-serif]`}
              >
                <Sparkles className={`size-3.5 ${skin.textSoft}`} /> {p.label}
              </button>
            ))}
          </div>
        </OsHero>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]" dir="rtl">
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
                      className={`relative flex min-h-[88px] flex-col items-start justify-between rounded-[16px] border p-3 text-right transition ${
                        on
                          ? `border-[#c8f542]/55 bg-[#c8f542]/10 ${skin.glow}`
                          : "border-white/[0.08] bg-[#0b0c0a] hover:border-[#c8f542]/30"
                      }`}
                    >
                      <span className="flex w-full items-center justify-between">
                        <Icon className={`size-5 ${on ? skin.text : "text-white/45"}`} aria-hidden />
                        {isLocked && <Lock className="size-3.5 text-[#d4af7a]/70" aria-label="נעול" />}
                      </span>
                      <span>
                        <span className={`block text-[14px] font-bold [font-family:var(--font-heebo),sans-serif] ${on ? "text-white" : "text-white/75"}`}>
                          {PROJECT_TYPE_LABELS[t]}
                        </span>
                        <span className="block font-mono text-[9px] uppercase tracking-[0.14em] text-white/30 [direction:ltr] [text-align:right]">
                          {PROJECT_TYPE_EN[t]}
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
                  className={`w-full resize-none rounded-2xl border ${skin.borderSoft} bg-black/50 px-4 py-3 text-[15px] text-white outline-none transition placeholder:text-white/25 ${skin.ring} [font-family:var(--font-heebo),sans-serif]`}
                />
              </label>
              <label className="mt-3 block">
                <span className="mb-1.5 block text-[12px] font-semibold text-white/50 [font-family:var(--font-heebo),sans-serif]">קהל יעד</span>
                <input
                  value={audience}
                  onChange={(e) => setAudience(e.target.value)}
                  maxLength={200}
                  placeholder="מי הלקוח / השחקן / הצופה"
                  className={`w-full rounded-2xl border ${skin.borderSoft} bg-black/50 px-4 py-3 text-[15px] text-white outline-none transition placeholder:text-white/25 ${skin.ring} [font-family:var(--font-heebo),sans-serif]`}
                />
              </label>
              <div className="mt-3">
                <span className="mb-1.5 block text-[12px] font-semibold text-white/50 [font-family:var(--font-heebo),sans-serif]">סגנון עיצובי</span>
                <div className="flex flex-wrap gap-2">
                  {STYLE_CHIPS.map((s) => {
                    const on = styles.includes(s);
                    return (
                      <button
                        key={s}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setStyles((prev) => (on ? prev.filter((x) => x !== s) : [...prev, s].slice(0, 4)))}
                        className={`h-9 rounded-full px-3.5 text-[12px] font-semibold transition [font-family:var(--font-heebo),sans-serif] ${
                          on ? "bg-[#c8f542] text-black" : "border border-white/[0.1] bg-white/[0.03] text-white/55 hover:text-white"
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
                      className={`flex h-12 items-center justify-center gap-2 rounded-[14px] border text-[13px] font-bold transition ${
                        on ? "border-[#c8f542]/55 bg-[#c8f542]/10 text-white" : "border-white/[0.08] bg-[#0b0c0a] text-white/60 hover:text-white"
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

          <aside className="lg:sticky lg:top-[132px] lg:self-start">
            <div className={`rounded-[22px] border ${skin.borderSoft} bg-[#0b0c0a]/90 p-5 backdrop-blur`}>
              <p className={`font-mono text-[10px] uppercase tracking-[0.22em] ${skin.textSoft} [direction:ltr] [text-align:right]`}>Build kit</p>
              <h2 className="mt-2 text-[20px] font-extrabold text-white [font-family:var(--font-heebo),sans-serif]">
                {PROJECT_TYPE_LABELS[type]} · {FORGE_TOOL_LABELS[tool]}
              </h2>
              <ul className="mt-4 space-y-2 text-[13px] text-white/55 [font-family:var(--font-heebo),sans-serif]">
                {["פרומפט־על עם בדיקה עצמית", "קובץ חוקים לפרויקט", "מפת שלבים Spec → QA", "שער מוכן למכור"].map((x) => (
                  <li key={x} className="flex items-center gap-2">
                    <Check className={`size-3.5 ${skin.text}`} /> {x}
                  </li>
                ))}
              </ul>
              {error && <p className="mt-4 rounded-xl bg-[#ff7a45]/10 px-3 py-2 text-[13px] text-[#ffb35c] [font-family:var(--font-heebo),sans-serif]">{error}</p>}
              <button
                type="button"
                disabled={busy}
                onClick={() => void forge()}
                className={`mt-5 inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-[14px] text-[15px] font-extrabold transition disabled:opacity-60 ${skin.solid} [font-family:var(--font-heebo),sans-serif]`}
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
      </div>

      {open && <AssetDrawer asset={open} accent="forge" onClose={() => setOpen(null)} onToast={showToast} onLocked={setLocked} />}
      {locked && (
        <div className="fixed inset-0 z-[85] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4" onClick={() => setLocked(null)} role="dialog" aria-modal="true">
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
    <section className="rounded-[22px] border border-white/[0.07] bg-black/30 p-4 sm:p-5">
      <div className="mb-4 flex items-baseline gap-3 border-b border-[#c8f542]/15 pb-3">
        <span className="font-mono text-[12px] text-[#c8f542]/55 [direction:ltr]">{n}</span>
        <h2 className="text-[19px] font-extrabold text-white [font-family:var(--font-heebo),sans-serif] sm:text-[22px]">{title}</h2>
      </div>
      {children}
    </section>
  );
}

type TabId = "prompt" | "rules" | "roadmap" | "qa";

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
    <section id="forge-result" className="mt-14 scroll-mt-32" dir="rtl">
      <div className={`mb-4 flex flex-wrap items-end justify-between gap-3 border-b ${tabSkin.borderSoft} pb-3`}>
        <div>
          <p className={`font-mono text-[10px] uppercase tracking-[0.22em] ${tabSkin.textSoft} [direction:ltr] [text-align:right]`}>
            {blueprint.meta.preview ? "Preview kit" : "Build kit ready"}
          </p>
          <h2 className="mt-1 text-[24px] font-extrabold text-white [font-family:var(--font-heebo),sans-serif] sm:text-[30px]">
            חבילת בנייה · {blueprint.meta.typeLabel} · {blueprint.meta.toolLabel}
          </h2>
        </div>
        <span className="font-mono text-[10px] text-white/30">{blueprint.assets.length} assets</span>
      </div>

      <div className="overflow-hidden rounded-[22px] border border-white/[0.08] bg-[#0a0b0a]">
        <div className="flex gap-1 overflow-x-auto border-b border-white/[0.07] p-2 scrollbar-none">
          {TABS.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              aria-pressed={tab === id}
              className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-[12px] px-3.5 text-[13px] font-bold transition [font-family:var(--font-heebo),sans-serif] ${
                tab === id ? `${tabSkin.bgSoft} ${tabSkin.text}` : "text-white/50 hover:text-white"
              }`}
            >
              <Icon className="size-3.5" />
              <span className={id === "rules" ? "font-mono text-[12px]" : ""}>{label}</span>
            </button>
          ))}
        </div>
        <div className="relative">
          <pre
            className="max-h-[52vh] overflow-auto whitespace-pre-wrap break-words px-5 py-5 text-[13px] leading-relaxed text-white/75 [font-family:var(--font-heebo),ui-sans-serif,sans-serif]"
            dir="rtl"
          >
            {tab === "prompt" ? visible : current.text}
          </pre>
          {tab === "prompt" && hiddenChars > 0 && (
            <div className="mx-5 mb-5 flex items-center gap-2 rounded-[14px] border border-[#d4af7a]/25 bg-[#d4af7a]/[0.06] px-4 py-3 text-[13px] text-[#f0d9a8]/85 [font-family:var(--font-heebo),sans-serif]">
              <Lock className="size-4 shrink-0" />
              נספח מוגן: הטקסט המלא של {blueprint.assets.length} החומרים ({Math.round(hiddenChars / 1000)}K תווים) נכנס להעתקה ולא מוצג על המסך.
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-2 border-t border-white/[0.07] p-3">
          <button
            type="button"
            onClick={() => void copy(tab, current.text)}
            className={`inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-[12px] text-[14px] font-extrabold ${tabSkin.solid} [font-family:var(--font-heebo),sans-serif]`}
          >
            {copied === tab ? <Check className="size-4" /> : <Copy className="size-4" />}
            {copied === tab ? "הועתק" : `העתקת ${current.label}`}
          </button>
          <button
            type="button"
            onClick={() => void copy(tab, TABS.map((t) => (t.id === "rules" ? `# ${t.label}\n\n${t.text}` : t.text)).join("\n\n---\n\n"))}
            className="inline-flex min-h-[46px] items-center justify-center rounded-[12px] border border-white/[0.12] px-4 text-[13px] font-semibold text-white/70 hover:text-white [font-family:var(--font-heebo),sans-serif]"
          >
            הכול בבת אחת
          </button>
        </div>
      </div>

      {blueprint.videos.length > 0 && (
        <div className="mt-8">
          <h3 className="mb-3 text-[17px] font-extrabold text-white [font-family:var(--font-heebo),sans-serif]">שיעורים שכדאי לראות קודם</h3>
          <div className="grid gap-3 md:grid-cols-2">
            {blueprint.videos.map((v) => (
              <AssetCard key={v.id} asset={v} accent={accent} onOpen={onOpen} onToast={onToast} onLocked={onLocked} />
            ))}
          </div>
        </div>
      )}

      <div className="mt-8">
        <h3 className="mb-3 text-[17px] font-extrabold text-white [font-family:var(--font-heebo),sans-serif]">החומרים שנבחרו מהכספת</h3>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {blueprint.assets.map((a) => (
            <AssetCard key={a.id} asset={a} accent={accent} onOpen={onOpen} onToast={onToast} onLocked={onLocked} />
          ))}
        </div>
      </div>
    </section>
  );
}
