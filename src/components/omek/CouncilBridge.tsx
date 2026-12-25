"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Cloud, Copy, Hand, Laptop, RefreshCw, X } from "lucide-react";
import type { BridgeState } from "@/lib/omek/council-client";
import { copyPlainText } from "./protected-copy";

const SUBS = [
  { id: "claude", name: "Claude", sub: "Pro / Max" },
  { id: "codex", name: "ChatGPT", sub: "Plus / Pro · Codex" },
  { id: "gemini", name: "Gemini", sub: "חשבון Google" },
] as const;

/** Live status of the three connection modes, above the war room. */
export function BridgeBar({
  bridge,
  cloudCount,
  cloudKeys,
  onRefresh,
  onHelp,
  onCloud,
}: {
  bridge: BridgeState;
  /** Cloud models this user can run now. */
  cloudCount: number;
  /** Paid / free provider keys the user connected. */
  cloudKeys: number;
  onRefresh: () => void;
  onHelp: () => void;
  onCloud: () => void;
}) {
  const online = bridge.status === "online";
  return (
    <section className="os-panel relative mb-5 overflow-clip rounded-[24px] p-4 sm:p-5" aria-label="חיבור מודלים">
      <div className="pointer-events-none absolute -top-16 right-10 h-32 w-72 rounded-full bg-[#ff7a45]/10 blur-3xl" aria-hidden />
      <div className="relative grid gap-3 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)]">
        {/* Local bridge */}
        <div className={`rounded-2xl border p-3.5 transition ${online ? "border-emerald-400/25 bg-emerald-400/[0.04]" : "border-white/[0.08] bg-black/25"}`}>
          <div className="flex items-center gap-2">
            <Laptop className="size-4 shrink-0 text-[#ff9a6c]" aria-hidden />
            <p className="text-[13px] font-extrabold text-white">המנויים שלי</p>
            <span
              className={`ms-auto inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                online ? "bg-emerald-400/10 text-emerald-300" : bridge.status === "checking" ? "bg-white/[0.06] text-white/50" : "bg-white/[0.06] text-white/55"
              }`}
              role="status"
            >
              <span className={`size-1.5 rounded-full ${online ? "bg-emerald-300 shadow-[0_0_8px_rgba(110,231,183,0.9)]" : bridge.status === "checking" ? "animate-pulse bg-white/40" : "bg-white/30"}`} />
              {online ? "מחובר" : bridge.status === "checking" ? "בודק…" : "לא מחובר"}
            </span>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {SUBS.map((s) => {
              const on = online && bridge.health.capabilities.chat.includes(s.id);
              return (
                <span
                  key={s.id}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11.5px] ${
                    on ? "border-[#ff7a45]/35 bg-[#ff7a45]/[0.08] text-white" : "border-white/[0.08] text-white/35"
                  }`}
                  title={s.sub}
                >
                  {on && <Check className="size-3 text-emerald-300" aria-hidden />}
                  {s.name}
                </span>
              );
            })}
            {online && (bridge.health.tools.ffmpeg.installed || bridge.health.capabilities.remotion) && (
              <span className="inline-flex items-center gap-1 rounded-full border border-white/[0.1] px-2.5 py-1 text-[11.5px] text-white/60">
                <Check className="size-3 text-emerald-300" aria-hidden />
                רינדור וידאו
              </span>
            )}
          </div>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={onHelp}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#ff7a45]/40 bg-[#ff7a45]/[0.08] px-3 text-[12px] font-bold text-[#ffb08a] transition hover:bg-[#ff7a45]/[0.14]"
            >
              {online ? "פרטי החיבור" : "חבר את המנויים שלך"}
            </button>
            <button
              type="button"
              onClick={onRefresh}
              className="inline-flex size-9 items-center justify-center rounded-xl border border-white/[0.1] text-white/50 transition hover:text-white"
              aria-label="בדיקה מחדש"
            >
              <RefreshCw className={`size-3.5 ${bridge.status === "checking" ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {/* Cloud */}
        <div className="rounded-2xl border border-white/[0.08] bg-black/25 p-3.5">
          <div className="flex items-center gap-2">
            <Cloud className="size-4 shrink-0 text-[#ff9a6c]" aria-hidden />
            <p className="text-[13px] font-extrabold text-white">ענן מהיר</p>
            <span className="ms-auto rounded-full bg-white/[0.06] px-2.5 py-1 text-[11px] font-bold text-white/60" dir="rtl">
              {cloudKeys ? `${cloudKeys} מפתחות` : `${cloudCount} מודלים`}
            </span>
          </div>
          <p className="mt-2 text-[12px] leading-relaxed text-white/45">OpenRouter, Google AI Studio (חינם), Anthropic, OpenAI ו-xAI. בלי התקנה.</p>
          <button
            type="button"
            onClick={onCloud}
            className="mt-3 inline-flex min-h-[36px] items-center rounded-xl border border-white/[0.12] px-3 text-[12px] font-bold text-white/75 transition hover:border-[#ff7a45]/35 hover:text-white"
          >
            חיבור מפתח
          </button>
        </div>

        {/* Manual */}
        <div className="rounded-2xl border border-white/[0.08] bg-black/25 p-3.5">
          <div className="flex items-center gap-2">
            <Hand className="size-4 shrink-0 text-[#ff9a6c]" aria-hidden />
            <p className="text-[13px] font-extrabold text-white">ידני עם המנוי</p>
            <span className="ms-auto rounded-full bg-white/[0.06] px-2.5 py-1 text-[11px] font-bold text-white/60">תמיד זמין</span>
          </div>
          <p className="mt-2 text-[12px] leading-relaxed text-white/45">
            כל סוכן מקבל פרומפט מוכן להעתקה ל-Claude, ChatGPT או Gemini, ומדביקים בחזרה את התשובה.
          </p>
        </div>
      </div>
    </section>
  );
}

function Command({ label, cmd }: { label: string; cmd: string }) {
  const [ok, setOk] = useState(false);
  return (
    <div className="mt-2">
      <p className="mb-1 text-[11.5px] font-semibold text-white/45">{label}</p>
      <div className="flex items-stretch gap-2">
        <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap rounded-xl border border-white/[0.08] bg-black/45 px-3 py-2.5 font-mono text-[12.5px] text-[#ffd7c2] [scrollbar-width:none]" dir="ltr">
          {cmd}
        </code>
        <button
          type="button"
          onClick={async () => {
            setOk(await copyPlainText(cmd));
            window.setTimeout(() => setOk(false), 1600);
          }}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] px-3 text-[12px] font-extrabold text-[#1a0e08] transition hover:brightness-110"
        >
          {ok ? <Check className="size-4" /> : <Copy className="size-4" />}
          {ok ? "הועתק" : "העתקה"}
        </button>
      </div>
    </div>
  );
}

/** How to start the bridge, and what it found once it runs. */
export function BridgeModal({ bridge, onClose, onRefresh }: { bridge: BridgeState; onClose: () => void; onRefresh: () => void }) {
  const [os, setOs] = useState<"win" | "mac">("win");
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    const id = window.setTimeout(() => {
      setOrigin(window.location.origin);
      if (!/windows/i.test(navigator.userAgent)) setOs("mac");
    }, 0);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const script = `${origin}/api/os/council/bridge`;
  const anywhere =
    os === "win"
      ? `iwr ${script} -OutFile omek-bridge.mjs; node omek-bridge.mjs`
      : `curl -fsSL ${script} -o omek-bridge.mjs && node omek-bridge.mjs`;
  const online = bridge.status === "online";

  return createPortal(
    <div className="fixed inset-0 z-[120] flex items-end justify-center bg-black/70 p-3 backdrop-blur-sm sm:items-center" onMouseDown={onClose}>
      <div
        dir="rtl"
        role="dialog"
        aria-modal="true"
        aria-label="חבר את המנויים שלך"
        onMouseDown={(e) => e.stopPropagation()}
        className="flex max-h-[92svh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-white/[0.1] bg-[#120d0a] shadow-[0_30px_80px_rgba(0,0,0,0.6)] [font-family:var(--font-heebo),sans-serif]"
      >
        <div className="flex items-start justify-between gap-3 px-5 pb-3 pt-5">
          <div>
            <h3 className="text-[18px] font-extrabold text-white">חבר את המנויים שלך</h3>
            <p className="mt-1 text-[12.5px] leading-relaxed text-white/55">
              Claude, ChatGPT ו-Gemini עובדים דרך המנוי שכבר יש לך, בלי לשלם על API. גשר קטן רץ במחשב שלך ומפעיל את הכלים הרשמיים שלהם.
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-white/40 hover:text-white" aria-label="סגירה">
            <X className="size-4" />
          </button>
        </div>

        <div className="overflow-y-auto border-t border-white/[0.07] px-5 pb-5 pt-4">
          <div className={`flex items-center gap-2 rounded-2xl border px-3.5 py-3 ${online ? "border-emerald-400/25 bg-emerald-400/[0.05]" : "border-white/[0.08] bg-black/25"}`} role="status">
            <span className={`size-2 rounded-full ${online ? "bg-emerald-300 shadow-[0_0_10px_rgba(110,231,183,0.9)]" : bridge.status === "checking" ? "animate-pulse bg-white/40" : "bg-white/30"}`} />
            <p className="text-[13px] font-bold text-white">
              {online ? `מחובר ל-localhost:4789 · גרסה ${bridge.health.version}` : bridge.status === "checking" ? "בודק חיבור ל-localhost:4789…" : "עוד לא רואים גשר על localhost:4789"}
            </p>
            <button type="button" onClick={onRefresh} className="ms-auto inline-flex items-center gap-1 text-[12px] font-semibold text-[#ff9a6c] hover:text-[#ffb08a]">
              <RefreshCw className={`size-3.5 ${bridge.status === "checking" ? "animate-spin" : ""}`} />
              בדיקה
            </button>
          </div>

          {online && (
            <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
              {Object.values(bridge.health.tools).map((t) => (
                <li key={t.id} className="flex items-center gap-2 rounded-xl border border-white/[0.06] bg-black/25 px-3 py-2 text-[12.5px]">
                  <span className={`size-1.5 shrink-0 rounded-full ${t.installed ? "bg-emerald-300" : "bg-white/20"}`} />
                  <span className={t.installed ? "font-semibold text-white" : "text-white/40"}>{t.label}</span>
                  <span className="ms-auto text-[11px] text-white/35" dir="ltr">
                    {t.installed ? (t.version ?? "✓") : "לא מותקן"}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <ol className="mt-5 space-y-4">
            <li>
              <p className="text-[13.5px] font-extrabold text-white">
                <span className="me-1.5 font-mono text-[11px] text-[#ff7a45]/80" dir="ltr">01</span>
                מתקינים ומתחברים פעם אחת לכלי של המנוי
              </p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-white/50">
                מספיק אחד מהם. אחרי ההתקנה מריצים את שם הכלי בטרמינל ומתחברים עם החשבון הרגיל שלכם.
              </p>
              <Command label="Claude (מנוי Pro / Max)" cmd="npm i -g @anthropic-ai/claude-code" />
              <Command label="ChatGPT (מנוי Plus / Pro)" cmd="npm i -g @openai/codex" />
              <Command label="Gemini (חשבון Google)" cmd="npm i -g @google/gemini-cli" />
            </li>
            <li>
              <p className="text-[13.5px] font-extrabold text-white">
                <span className="me-1.5 font-mono text-[11px] text-[#ff7a45]/80" dir="ltr">02</span>
                מפעילים את הגשר ומשאירים את החלון פתוח
              </p>
              <div className="mt-2 inline-flex rounded-xl border border-white/[0.08] bg-black/30 p-0.5" role="tablist">
                {(
                  [
                    ["win", "Windows"],
                    ["mac", "Mac / Linux"],
                  ] as const
                ).map(([id, l]) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={os === id}
                    onClick={() => setOs(id)}
                    className={`rounded-lg px-3 py-1.5 text-[12px] font-bold transition ${os === id ? "bg-[#ff7a45]/[0.16] text-white" : "text-white/50 hover:text-white"}`}
                  >
                    {l}
                  </button>
                ))}
              </div>
              <Command label="מכל תיקייה (דורש Node.js 18+)" cmd={anywhere} />
              <Command label="מתוך תיקיית הפרויקט" cmd="npm run bridge" />
            </li>
            <li>
              <p className="text-[13.5px] font-extrabold text-white">
                <span className="me-1.5 font-mono text-[11px] text-[#ff7a45]/80" dir="ltr">03</span>
                חוזרים לכאן
              </p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-white/50">
                הנקודה הירוקה נדלקת לבד, והסוכנים עוברים למנויים שזוהו. לרינדור סרטונים מקומי מתקינים גם FFmpeg (או מגדירים פרויקט Remotion ב-OMEK_REMOTION_PROJECT).
              </p>
            </li>
          </ol>

          <p className="mt-5 rounded-xl border border-white/[0.06] bg-black/25 px-3.5 py-3 text-[11.5px] leading-relaxed text-white/45">
            הגשר מאזין רק למחשב שלך (127.0.0.1) ומקבל בקשות רק מהאתר הזה. Claude רץ בלי כלים בכלל, ו-Codex ו-Gemini רצים בתיקייה זמנית בלי הרשאות כתיבה. הטקסט עובר דרך stdin, אף פעם לא כפקודה.
          </p>
        </div>
      </div>
    </div>,
    document.body,
  );
}
