"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Copy, Download, Loader2, Lock, Palette, PackageCheck, Rocket, Square } from "lucide-react";
import Link from "next/link";
import { authFetch } from "@/lib/auth-fetch";
import { ACTIVE_BRAND_KEY, brandCss, brandMarkdown, slugName, type BrandKit } from "@/lib/omek/brand/kit";
import { makeZip } from "@/lib/omek/factory/zip-write";
import { copyPlainText } from "./protected-copy";
import { OsHero, OsShell } from "./OsShell";
import { OsToast } from "./OsToast";
import { SKILLS_CHANGED } from "./SkillDraftCard";
import { TenMeter } from "./TenMeter";
import { useOsViewer } from "./useOsViewer";

type Kind = "site" | "store" | "app" | "game";
type Step = "brand" | "build" | "video" | "launch";
type Output = { title: string; markdown: string; score: number; missing: string[]; model: string; improved: boolean };
type State = "idle" | "run" | "done" | "error";

const F = "[font-family:var(--font-heebo),sans-serif]";
const field = `w-full rounded-xl border border-[#ff7a45]/20 bg-black/55 px-3 py-2.5 text-[16px] text-white outline-none transition placeholder:text-white/25 focus:border-[#ff7a45]/50 sm:text-[14px] ${F}`;
const btn = `inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] px-5 text-[14px] font-extrabold text-[#1a0e08] shadow-[0_10px_28px_-12px_rgba(255,122,69,0.95)] transition hover:brightness-110 disabled:opacity-50 ${F}`;
const ghost = `inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/[0.14] px-3.5 text-[13px] font-semibold text-white/75 transition hover:border-[#ff7a45]/40 hover:text-white disabled:opacity-40 ${F}`;

const KINDS: { id: Kind; label: string }[] = [
  { id: "site", label: "אתר" },
  { id: "store", label: "חנות" },
  { id: "app", label: "אפליקציה" },
  { id: "game", label: "משחק" },
];
const STEPS: { id: Step; label: string; hint: string }[] = [
  { id: "brand", label: "ערכת מותג", hint: "צבעים, גופנים וטון" },
  { id: "build", label: "סקיל לבנייה", hint: "האתר, החנות, האפליקציה או המשחק" },
  { id: "video", label: "סקיל לסרטון השקה", hint: "ריל של 30 שניות באותו מותג" },
  { id: "launch", label: "תוכנית השקה", hint: "7 ימים, פוסטים ווואטסאפ" },
];

/** /max: one brief, and Max runs the skills in a row: brand, build, launch video, launch plan. */
export function MaxApp() {
  const viewer = useOsViewer();
  const pro = viewer.tier === "pro" || viewer.tier === "admin";
  const [business, setBusiness] = useState("");
  const [audience, setAudience] = useState("");
  const [goal, setGoal] = useState("");
  const [kind, setKind] = useState<Kind>("site");
  const [url, setUrl] = useState("");
  const [brandId, setBrandId] = useState<string | null>(null);
  const [state, setState] = useState<Record<Step, State>>({ brand: "idle", build: "idle", video: "idle", launch: "idle" });
  const [brand, setBrand] = useState<BrandKit | null>(null);
  const [outs, setOuts] = useState<Partial<Record<Exclude<Step, "brand">, Output>>>({});
  const [running, setRunning] = useState(false);
  const [toast, setToast] = useState<{ m: string; t: "ok" | "warn" } | null>(null);
  const stopRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const id = window.setTimeout(() => setBrandId(window.localStorage.getItem(ACTIVE_BRAND_KEY)), 0);
    return () => window.clearTimeout(id);
  }, []);

  const brief = () => ({ business: business.trim(), audience: audience.trim() || undefined, goal: goal.trim() || undefined, kind, url: url.trim() || undefined });

  async function call(step: Step, extra: Record<string, unknown>, signal: AbortSignal) {
    const r = await authFetch("/api/os/max", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ step, brief: brief(), ...extra }), signal });
    const d = (await r.json().catch(() => ({}))) as { brand?: BrandKit; output?: Output; message?: string };
    if (!r.ok) throw new Error(d.message || "השלב נכשל");
    return d;
  }

  async function run(from: Step = "brand") {
    if (business.trim().length < 8) return setToast({ m: "כתבו לפחות משפט אחד על העסק", t: "warn" });
    const ctrl = new AbortController();
    stopRef.current = ctrl;
    setRunning(true);
    const order: Step[] = ["brand", "build", "video", "launch"];
    const start = order.indexOf(from);
    setState((s) => Object.fromEntries(order.map((k, i) => [k, i < start ? s[k] : "idle"])) as Record<Step, State>);
    let kit = from === "brand" ? null : brand;
    const titles: { build?: string; video?: string } = { build: outs.build?.title, video: outs.video?.title };
    try {
      for (const step of order.slice(start)) {
        setState((s) => ({ ...s, [step]: "run" }));
        if (step === "brand") {
          const d = await call("brand", { brandId: brandId ?? undefined }, ctrl.signal);
          kit = d.brand!;
          setBrand(kit);
        } else {
          const d = await call(step, { brand: kit, titles }, ctrl.signal);
          const o = d.output!;
          if (step === "build") titles.build = o.title;
          if (step === "video") titles.video = o.title;
          setOuts((p) => ({ ...p, [step]: o }));
        }
        setState((s) => ({ ...s, [step]: "done" }));
      }
      setToast({ m: "Max סיים. החבילה מוכנה להורדה", t: "ok" });
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      setState((s) => {
        const failed = (Object.keys(s) as Step[]).find((k) => s[k] === "run");
        return failed ? { ...s, [failed]: "error" } : s;
      });
      setToast({ m: (e as Error).message, t: "warn" });
    } finally {
      setRunning(false);
      stopRef.current = null;
    }
  }

  function stop() {
    stopRef.current?.abort();
    setState((s) => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v === "run" ? "idle" : v])) as Record<Step, State>);
  }

  const failed = (Object.keys(state) as Step[]).find((k) => state[k] === "error");
  const allDone = (Object.values(state) as State[]).every((v) => v === "done");

  function folderOf(md: string, fallback: string) {
    return md.match(/^name:\s*([a-z0-9-]+)/m)?.[1] || fallback;
  }

  function downloadZip() {
    if (!brand) return;
    const files: { path: string; content: string }[] = [
      { path: "BRAND.md", content: brandMarkdown(brand) },
      { path: "brand.css", content: brandCss(brand) },
    ];
    if (outs.build) files.push({ path: `.claude/skills/${folderOf(outs.build.markdown, "build")}/SKILL.md`, content: outs.build.markdown });
    if (outs.video) files.push({ path: `.claude/skills/${folderOf(outs.video.markdown, "launch-video")}/SKILL.md`, content: outs.video.markdown });
    if (outs.launch) files.push({ path: "LAUNCH-PLAN.md", content: outs.launch.markdown });
    files.push({
      path: "START.md",
      content: `# מתחילים כאן\n\n1. שמים את התיקייה הזו בשורש הפרויקט (התיקייה .claude/skills נטענת לבד ב-Claude Code; ב-Cursor מעתיקים כל SKILL.md ל-.cursor/rules).\n2. פותחים Claude Code ומדביקים:\n\n   «השתמש ב-BRAND.md וב-brand.css לכל צבע, גופן וטון. בנה עם הסקיל ${outs.build ? folderOf(outs.build.markdown, "build") : ""} שלב אחרי שלב, ובדוק מול רשימת הבדיקה שלו אחרי כל שלב.»\n\n3. אחרי שהבנייה מוכנה: הסקיל ${outs.video ? folderOf(outs.video.markdown, "launch-video") : ""} לסרטון ההשקה.\n4. LAUNCH-PLAN.md: 7 הימים שלפני ההשקה, יום ההשקה, והפוסטים.\n`,
    });
    const url = URL.createObjectURL(makeZip(files));
    const a = document.createElement("a");
    a.href = url;
    a.download = `max-${slugName(brand.logoText || brand.name)}.zip`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  async function saveSkills() {
    const list = [outs.build, outs.video].filter(Boolean) as Output[];
    let saved = 0;
    for (const o of list) {
      const r = await authFetch("/api/os/skills", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ title: o.title.slice(0, 140), skillMd: o.markdown }) });
      if (r.ok) saved += 1;
      else {
        const d = (await r.json().catch(() => ({}))) as { message?: string };
        setToast({ m: d.message || "השמירה נכשלה", t: "warn" });
      }
    }
    if (saved) {
      window.dispatchEvent(new Event(SKILLS_CHANGED));
      setToast({ m: `${saved} סקילים נשמרו ב«הסקילים שלי»`, t: "ok" });
    }
  }

  return (
    <OsShell active="max">
      <OsHero eyebrow="Max · פרו" title="תיאור אחד. השקה שלמה." sub="מתארים את העסק, ו-Max מריץ ברצף: ערכת מותג, סקיל לבנייה ברמת 10, סקיל לסרטון השקה באותו מותג ותוכנית השקה. בסוף מורידים חבילה אחת ל-Claude Code או ל-Cursor." />

      {viewer.ready && !pro ? (
        <section className="os-panel rounded-[24px] p-6 text-center" dir="rtl">
          <Lock className="mx-auto size-6 text-[#ffb35c]" />
          <p className={`mt-3 text-[18px] font-extrabold text-white ${F}`}>Max פתוח במסלול פרו</p>
          <p className={`mx-auto mt-1 max-w-md text-[13px] text-white/50 ${F}`}>במסלולים האחרים אפשר לבנות כל חלק בנפרד: ערכת מותג, בונה הסקילים והמפעל.</p>
          <Link href="/upgrade" className={`${btn} mt-4`}>לראות את המסלולים</Link>
        </section>
      ) : (
        <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_360px]" dir="rtl">
          <div className="min-w-0 space-y-6">
            <section className="os-panel space-y-3 rounded-[24px] p-4 sm:p-6">
              <label className={`block text-[12px] text-white/50 ${F}`}>
                העסק, במשפט או שניים
                <textarea className={`${field} mt-1 min-h-[96px] resize-y`} value={business} onChange={(e) => setBusiness(e.target.value)} maxLength={1500} placeholder="למשל: אטלייה לציפורניים בטבריה, עבודה אחת-על-אחת, קהל נשים 20–45 שמגיעות מאינסטגרם" />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className={`text-[12px] text-white/50 ${F}`}>
                  קהל (לא חובה)
                  <input className={`${field} mt-1`} value={audience} onChange={(e) => setAudience(e.target.value)} maxLength={300} />
                </label>
                <label className={`text-[12px] text-white/50 ${F}`}>
                  המטרה (לא חובה)
                  <input className={`${field} mt-1`} value={goal} onChange={(e) => setGoal(e.target.value)} maxLength={300} placeholder="למשל: 30 תורים בחודש הראשון" />
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className={`text-[12px] text-white/50 ${F}`}>מה בונים:</span>
                {KINDS.map((k) => (
                  <button key={k.id} type="button" onClick={() => setKind(k.id)} className={`rounded-lg px-3 py-1.5 text-[13px] font-semibold ${F} ${kind === k.id ? "bg-white text-black" : "border border-white/10 text-white/60"}`}>
                    {k.label}
                  </button>
                ))}
              </div>
              <label className={`block text-[12px] text-white/50 ${F}`}>
                אתר קיים או ריפו ב-GitHub, כדי לשמור על הזהות (לא חובה)
                <input className={`${field} mt-1`} dir="ltr" value={url} onChange={(e) => setUrl(e.target.value)} maxLength={500} placeholder="https://…" />
              </label>
              <p className={`flex items-center gap-1.5 text-[12px] text-white/45 ${F}`}>
                <Palette className="size-3.5" />
                {brandId ? "Max ישתמש בערכת המותג הפעילה שלך." : "אין ערכת מותג פעילה, אז Max ייצור אחת מהתיאור."}{" "}
                <Link href="/brand" className="text-[#ffb08a] underline-offset-2 hover:underline">ערכות מותג</Link>
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <button type="button" className={btn} disabled={running || !viewer.signedIn} onClick={() => void run("brand")}>
                  {running ? <Loader2 className="size-4 animate-spin" /> : <Rocket className="size-4" />}
                  {running ? "Max עובד… (כמה דקות)" : "להריץ את Max"}
                </button>
                {running && (
                  <button type="button" className={ghost} onClick={stop}>
                    <Square className="size-4" /> עצירה
                  </button>
                )}
                {failed && !running && (
                  <button type="button" className={ghost} onClick={() => void run(failed)}>
                    להמשיך מהשלב שנכשל
                  </button>
                )}
              </div>
              {!viewer.signedIn && viewer.ready && <p className={`text-[12px] text-[#ffd9a3] ${F}`}>צריך להתחבר כדי להריץ את Max.</p>}
            </section>

            {(["build", "video", "launch"] as const).map((k) =>
              outs[k] ? <ResultCard key={k} label={STEPS.find((s) => s.id === k)!.label} out={outs[k]!} ten={k !== "launch"} hint={kind === "game" && k === "build" ? "משחק" : k === "video" ? "סרטון" : "אתר"} /> : null,
            )}
          </div>

          <aside className="min-w-0 space-y-4 xl:sticky xl:top-24 xl:self-start">
            <section className="os-panel rounded-[24px] p-4">
              <p className={`mb-3 text-[13px] font-bold text-white ${F}`}>ההתקדמות</p>
              <ol className="relative space-y-3">
                {STEPS.map((s, i) => {
                  const st = state[s.id];
                  return (
                    <li key={s.id} className="flex items-start gap-3">
                      <span className={`os-num mt-0.5 size-8 shrink-0 rounded-xl text-[12px] font-bold ${st === "done" ? "!border-[#7be0a0]/50 !text-[#a6f0c1]" : st === "error" ? "!border-[#ff8a7a]/60 !text-[#ffb0a5]" : ""} ${st === "run" ? "os-building" : ""}`}>
                        {st === "done" ? <Check className="size-4" /> : st === "run" ? <Loader2 className="size-4 animate-spin" /> : i + 1}
                      </span>
                      <span className="min-w-0">
                        <span className={`block text-[13px] font-semibold ${st === "idle" ? "text-white/55" : "text-white"} ${F}`}>{s.label}</span>
                        <span className={`block text-[11px] text-white/40 ${F}`}>
                          {st === "error" ? "נכשל. אפשר להמשיך מכאן." : s.id !== "brand" && outs[s.id as Exclude<Step, "brand">] ? `ציון ${outs[s.id as Exclude<Step, "brand">]!.score} מתוך 10${outs[s.id as Exclude<Step, "brand">]!.improved ? " · הושלם אוטומטית" : ""}` : s.hint}
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ol>
              {brand && (
                <div className="mt-4 rounded-xl border border-white/[0.07] bg-black/30 p-3">
                  <p className={`text-[12px] font-semibold text-white/80 ${F}`}>{brand.name}</p>
                  <div className="mt-2 flex gap-1">
                    {Object.values(brand.colors).map((c) => <span key={c} className="size-5 rounded" style={{ background: c }} />)}
                  </div>
                  <p className={`mt-2 text-[11px] text-white/40 ${F}`}>{brand.fonts.display} · {brand.fonts.body}</p>
                </div>
              )}
              <div className="mt-4 grid gap-2">
                <button type="button" className={btn} disabled={!allDone} onClick={downloadZip}>
                  <Download className="size-4" /> הורדת החבילה (ZIP)
                </button>
                <button type="button" className={ghost} disabled={!outs.build && !outs.video} onClick={() => void saveSkills()}>
                  <PackageCheck className="size-4" /> שמירה ל«הסקילים שלי»
                </button>
              </div>
            </section>
          </aside>
        </div>
      )}
      {toast && <OsToast message={toast.m} tone={toast.t} onDone={() => setToast(null)} />}
    </OsShell>
  );
}

function ResultCard({ label, out, ten, hint }: { label: string; out: Output; ten: boolean; hint: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  return (
    <section className="os-fade os-done-pop overflow-hidden rounded-[22px] border border-[#ff7a45]/30 bg-gradient-to-b from-[#1a130e] to-[#0c0a09]">
      <div className="flex items-center gap-3 border-b border-[#ff7a45]/15 px-4 py-3">
        <span className="os-num size-8 shrink-0 rounded-xl"><Check className="size-4" /></span>
        <div className={`min-w-0 flex-1 ${F}`}>
          <p className="text-[11px] font-semibold text-[#ff9a6c]">{label}</p>
          <p className="truncate text-[15px] font-extrabold text-white" dir="auto">{out.title}</p>
        </div>
      </div>
      <pre dir="auto" className={`whitespace-pre-wrap break-words px-4 py-3 text-[12.5px] leading-[1.75] text-white/70 ${open ? "max-h-[52svh] overflow-auto" : "max-h-[9rem] overflow-hidden"}`}>
        {open ? out.markdown : out.markdown.split("\n").slice(0, 7).join("\n")}
      </pre>
      {ten && <TenMeter text={out.markdown} hint={hint} />}
      <div className="flex flex-wrap gap-2 border-t border-[#ff7a45]/12 bg-black/25 p-2.5">
        <button type="button" className={ghost} onClick={() => setOpen((v) => !v)}>
          <ChevronDown className={`size-4 transition ${open ? "rotate-180" : ""}`} /> {open ? "צמצום" : "הכול"}
        </button>
        <button type="button" className={ghost} onClick={() => void copyPlainText(out.markdown).then((ok) => { if (ok) { setCopied(true); window.setTimeout(() => setCopied(false), 1500); } })}>
          {copied ? <Check className="size-4" /> : <Copy className="size-4" />} העתקה
        </button>
      </div>
    </section>
  );
}
