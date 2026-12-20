"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ClipboardPaste,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { authFetch } from "@/lib/auth-fetch";

/** The official page where people create a Gemini key. */
export const AI_STUDIO_KEYS_URL = "https://aistudio.google.com/apikey";

const STEPS = ["למה", "יצירת מפתח", "הדבקה", "בדיקה", "מחובר"] as const;

type CheckState =
  | { kind: "idle" }
  | { kind: "checking" }
  | { kind: "error"; message: string; hint?: string }
  | { kind: "ok"; last4: string };

/**
 * Five-step wizard for connecting a personal Gemini key.
 * The key goes to our server once, is checked with Google, stored encrypted,
 * and is never shown again (only its last 4 characters).
 */
export function KeyWizard({
  open,
  onClose,
  connected,
  last4,
  onChanged,
}: {
  open: boolean;
  onClose: () => void;
  connected: boolean;
  last4: string;
  onChanged: () => void;
}) {
  const [step, setStep] = useState(connected ? 4 : 0);
  const [key, setKey] = useState("");
  const [show, setShow] = useState(false);
  const [check, setCheck] = useState<CheckState>({ kind: "idle" });
  const [removing, setRemoving] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  useEffect(() => {
    if (step === 2) window.setTimeout(() => inputRef.current?.focus(), 60);
  }, [step]);

  if (!open) return null;

  async function paste() {
    try {
      const t = await navigator.clipboard.readText();
      if (t) setKey(t.trim());
    } catch {
      inputRef.current?.focus();
    }
  }

  async function verify() {
    setStep(3);
    setCheck({ kind: "checking" });
    try {
      const res = await authFetch("/api/os/assistant/key", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ key }),
      });
      const body = (await res.json().catch(() => ({}))) as { last4?: string; message?: string; hint?: string };
      // The key leaves browser memory as soon as the server answers.
      setKey("");
      if (!res.ok) {
        setCheck({ kind: "error", message: body.message || "הבדיקה נכשלה", hint: body.hint });
        return;
      }
      setCheck({ kind: "ok", last4: body.last4 || "" });
      onChanged();
      window.setTimeout(() => setStep(4), 900);
    } catch {
      setCheck({ kind: "error", message: "אין חיבור לאינטרנט כרגע", hint: "בדקו את החיבור ונסו שוב." });
    }
  }

  async function remove() {
    setRemoving(true);
    try {
      const res = await authFetch("/api/os/assistant/key", { method: "DELETE" });
      if (res.ok) {
        onChanged();
        setConfirmRemove(false);
        setCheck({ kind: "idle" });
        setStep(0);
      }
    } finally {
      setRemoving(false);
    }
  }

  const shownLast4 = check.kind === "ok" ? check.last4 : last4;

  return (
    <div
      className="os-fade fixed inset-0 z-[110] flex items-end justify-center bg-[#070605]/85 backdrop-blur-md sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="חיבור מפתח Gemini"
      onClick={onClose}
    >
      <div
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
        className="os-panel relative flex max-h-[94svh] w-full max-w-xl flex-col overflow-hidden rounded-t-[28px] border-[#ff7a45]/20 sm:rounded-[28px]"
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-[radial-gradient(ellipse_70%_100%_at_80%_0%,rgba(255,122,69,0.2),transparent_70%)]" aria-hidden />
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-white/15 sm:hidden" aria-hidden />

        <div className="relative flex items-start gap-3 px-5 pt-4 sm:px-7 sm:pt-6">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#ff7a45] to-[#ffb35c] text-[#1a0e08] shadow-[0_14px_34px_-12px_rgba(255,122,69,0.95)]">
            <KeyRound className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-semibold text-[#ff9a6c] [font-family:var(--font-heebo),sans-serif]">
              שלב {step + 1} מתוך {STEPS.length}
            </p>
            <h2 className="text-[20px] font-extrabold leading-snug text-white [font-family:var(--font-heebo),sans-serif] sm:text-[22px]">
              חיבור מפתח Gemini אישי
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex size-10 shrink-0 items-center justify-center rounded-full border border-white/[0.12] bg-white/[0.03] text-white/55 transition hover:border-[#ff7a45]/40 hover:text-white"
            aria-label="סגירה"
          >
            <X className="size-4" />
          </button>
        </div>

        <ol className="relative mt-5 flex items-center gap-1.5 px-5 sm:px-7" aria-label="שלבים">
          {STEPS.map((s, i) => (
            <li key={s} className="flex min-w-0 flex-1 flex-col gap-1.5">
              <span
                className={`h-1.5 rounded-full transition-all duration-500 ${
                  i < step ? "bg-[#ff7a45]" : i === step ? "bg-gradient-to-l from-[#ff7a45] to-[#ffb35c] shadow-[0_0_12px_rgba(255,122,69,0.7)]" : "bg-white/[0.08]"
                }`}
              />
              <span className={`truncate text-[10px] [font-family:var(--font-heebo),sans-serif] sm:text-[11px] ${i <= step ? "text-white/70" : "text-white/30"}`}>
                {s}
              </span>
            </li>
          ))}
        </ol>

        <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5 sm:px-7 sm:pb-7">
          {step === 0 && (
            <div className="os-fade space-y-4">
              <p className="text-[15px] leading-relaxed text-white/70 [font-family:var(--font-heebo),sans-serif]">
                האדריכל רץ על Gemini של Google. כשמחברים מפתח אישי, הוא עובד על המכסה שלכם, בלי הגבלת השאלות של האתר.
              </p>
              <ul className="space-y-2.5">
                {[
                  ["חינם", "יצירת מפתח ב־Google AI Studio לא עולה כסף ולא דורשת כרטיס אשראי."],
                  ["מוצפן ונשאר שלכם", "המפתח נשמר אצלנו מוצפן, לא מוצג שוב ולא נשלח לשום מקום חוץ מ־Google."],
                  ["מוחקים בכל רגע", "כפתור אחד מסיר את המפתח מהאתר. אפשר גם לבטל אותו ב־AI Studio."],
                ].map(([t, d]) => (
                  <li key={t} className="flex items-start gap-3 rounded-2xl border border-white/[0.07] bg-black/25 px-4 py-3">
                    <span className="os-num mt-0.5 size-6 shrink-0 rounded-full"><Check className="size-3.5" /></span>
                    <span className="[font-family:var(--font-heebo),sans-serif]">
                      <span className="block text-[14px] font-bold text-white">{t}</span>
                      <span className="block text-[13px] leading-relaxed text-white/50">{d}</span>
                    </span>
                  </li>
                ))}
              </ul>
              <p className="rounded-2xl border border-[#d4af7a]/20 bg-[#d4af7a]/[0.05] px-4 py-3 text-[12px] leading-relaxed text-[#f0d9a8]/80 [font-family:var(--font-heebo),sans-serif]">
                חשוב לדעת: במסלול החינמי של Gemini יש מגבלת בקשות יומית, ו־Google רשאית להשתמש במה שנשלח כדי לשפר את המודלים. לעבודה עם פרטים רגישים של לקוחות, כדאי להפעיל חיוב בחשבון Google.
              </p>
              <PrimaryButton onClick={() => setStep(1)}>מתחילים</PrimaryButton>
            </div>
          )}

          {step === 1 && (
            <div className="os-fade space-y-4">
              <p className="text-[15px] leading-relaxed text-white/70 [font-family:var(--font-heebo),sans-serif]">
                שלוש לחיצות ב־Google AI Studio. הדף נפתח בלשונית חדשה, וחוזרים לכאן עם המפתח.
              </p>
              <div className="grid gap-3">
                <MiniStep n={1} title="נכנסים עם חשבון Google" text="אותו חשבון Gmail שאתם עובדים איתו.">
                  <MockBar label="aistudio.google.com/apikey" />
                </MiniStep>
                <MiniStep n={2} title="לוחצים על Create API key" text="אם מבקשים לבחור פרויקט, בוחרים את ברירת המחדל.">
                  <MockButton label="Create API key" />
                </MiniStep>
                <MiniStep n={3} title="מעתיקים את המפתח" text="בכפתור ההעתקה שליד המפתח, כדי שלא יחסר אף תו.">
                  <MockKey />
                </MiniStep>
              </div>
              <a
                href={AI_STUDIO_KEYS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl border border-[#ff7a45]/40 bg-[#ff7a45]/[0.08] text-[14px] font-bold text-[#ffb08a] transition hover:bg-[#ff7a45]/[0.14] [font-family:var(--font-heebo),sans-serif]"
              >
                <ExternalLink className="size-4" /> פתיחת Google AI Studio
              </a>
              <PrimaryButton onClick={() => setStep(2)}>העתקתי את המפתח</PrimaryButton>
              <BackLink onClick={() => setStep(0)} />
            </div>
          )}

          {step === 2 && (
            <form
              className="os-fade space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (key.trim().length >= 30) void verify();
              }}
            >
              <p className="text-[15px] leading-relaxed text-white/70 [font-family:var(--font-heebo),sans-serif]">
                מדביקים כאן את המפתח. הוא נבדק מול Google לפני שנשמר.
              </p>
              <div className="relative">
                <input
                  ref={inputRef}
                  value={key}
                  onChange={(e) => setKey(e.target.value)}
                  type={show ? "text" : "password"}
                  dir="ltr"
                  inputMode="text"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  name="omek-gemini-key"
                  placeholder="הדביקו את המפתח כאן"
                  className="min-h-[56px] w-full rounded-2xl border border-[#ff7a45]/25 bg-black/60 pl-24 pr-4 font-mono text-[16px] tracking-wide text-[#ffe0a8] outline-none transition placeholder:text-right placeholder:font-sans placeholder:tracking-normal placeholder:text-white/25 focus:border-[#ff7a45]/55 focus:shadow-[0_0_0_3px_rgba(255,122,69,0.12)]"
                />
                <div className="absolute left-2 top-1/2 flex -translate-y-1/2 gap-1">
                  <button
                    type="button"
                    onClick={() => setShow((v) => !v)}
                    className="flex size-10 items-center justify-center rounded-xl text-white/45 transition hover:bg-white/[0.06] hover:text-white"
                    aria-label={show ? "הסתרת המפתח" : "הצגת המפתח"}
                  >
                    {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => void paste()}
                    className="flex size-10 items-center justify-center rounded-xl text-[#ff9a6c] transition hover:bg-[#ff7a45]/10"
                    aria-label="הדבקה"
                  >
                    <ClipboardPaste className="size-4" />
                  </button>
                </div>
              </div>
              <p className="flex items-center gap-2 text-[12px] text-white/40 [font-family:var(--font-heebo),sans-serif]">
                <Lock className="size-3.5 text-[#ff9a6c]" />
                החיבור מוצפן, והמפתח נשמר מוצפן בשרת. אחרי השמירה רואים רק את 4 התווים האחרונים.
              </p>
              <PrimaryButton type="submit" disabled={key.trim().length < 30}>
                בדיקה ושמירה
              </PrimaryButton>
              <BackLink onClick={() => setStep(1)} />
            </form>
          )}

          {step === 3 && (
            <div className="os-fade space-y-4" aria-live="polite">
              {check.kind === "checking" && (
                <div className="flex flex-col items-center gap-4 py-8 text-center">
                  <span className="relative flex size-16 items-center justify-center">
                    <span className="absolute inset-0 animate-ping rounded-full bg-[#ff7a45]/20" />
                    <Loader2 className="size-9 animate-spin text-[#ff9a6c]" />
                  </span>
                  <p className="text-[16px] font-bold text-white [font-family:var(--font-heebo),sans-serif]">בודקים את המפתח מול Google…</p>
                </div>
              )}
              {check.kind === "ok" && (
                <div className="flex flex-col items-center gap-3 py-8 text-center">
                  <span className="flex size-16 items-center justify-center rounded-full bg-gradient-to-br from-[#ff7a45] to-[#ffb35c] text-[#1a0e08] shadow-[0_18px_40px_-14px_rgba(255,122,69,0.95)]">
                    <Check className="size-8" />
                  </span>
                  <p className="text-[18px] font-extrabold text-white [font-family:var(--font-heebo),sans-serif]">המפתח תקין ונשמר</p>
                </div>
              )}
              {check.kind === "error" && (
                <div className="space-y-4">
                  <div className="flex items-start gap-3 rounded-2xl border border-[#ffb35c]/30 bg-[#ff7a45]/[0.07] px-4 py-4">
                    <AlertTriangle className="mt-0.5 size-5 shrink-0 text-[#ffb35c]" />
                    <div className="[font-family:var(--font-heebo),sans-serif]">
                      <p className="text-[15px] font-bold text-white">{check.message}</p>
                      {check.hint && <p className="mt-1 text-[13px] leading-relaxed text-white/60">{check.hint}</p>}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-white/[0.07] bg-black/25 px-4 py-3">
                    <p className="text-[12px] font-semibold text-[#ff9a6c] [font-family:var(--font-heebo),sans-serif]">תיקונים נפוצים</p>
                    <ul className="mt-2 space-y-1.5 text-[13px] text-white/60 [font-family:var(--font-heebo),sans-serif]">
                      <li>• העתיקו שוב בכפתור ההעתקה של AI Studio, כדי שלא יחסר תו.</li>
                      <li>• מפתח שנוצר עכשיו עובד בדרך כלל תוך דקה. אפשר לחכות רגע ולנסות שוב.</li>
                      <li>• מפתח ישן ולא מוגבל נחסם אצל Google. צרו מפתח חדש ב־AI Studio.</li>
                    </ul>
                  </div>
                  <PrimaryButton onClick={() => setStep(2)}>ניסיון נוסף</PrimaryButton>
                  <BackLink onClick={() => setStep(1)} label="חזרה להוראות" />
                </div>
              )}
            </div>
          )}

          {step === 4 && (
            <div className="os-fade space-y-4">
              <div className="flex items-center gap-3 rounded-2xl border border-[#ff7a45]/30 bg-[#ff7a45]/[0.07] px-4 py-4">
                <ShieldCheck className="size-6 shrink-0 text-[#ff9a6c]" />
                <div className="min-w-0 flex-1 [font-family:var(--font-heebo),sans-serif]">
                  <p className="text-[15px] font-bold text-white">המפתח האישי מחובר</p>
                  <p className="mt-0.5 font-mono text-[14px] tracking-widest text-[#ffe0a8]" dir="ltr">
                    ••••••••{shownLast4 || "····"}
                  </p>
                </div>
              </div>
              <p className="text-[13px] leading-relaxed text-white/50 [font-family:var(--font-heebo),sans-serif]">
                המפתח שמור מוצפן ולא יוצג שוב. האדריכל ישתמש בו רק כשאתם שולחים לו הודעה.
              </p>
              <PrimaryButton onClick={onClose}>
                <Sparkles className="size-4" /> להתחיל לעבוד
              </PrimaryButton>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCheck({ kind: "idle" });
                    setStep(2);
                  }}
                  className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-white/[0.12] bg-white/[0.03] text-[13px] font-semibold text-white/75 transition hover:border-[#ff7a45]/35 hover:text-white [font-family:var(--font-heebo),sans-serif]"
                >
                  <KeyRound className="size-4" /> החלפת מפתח
                </button>
                {confirmRemove ? (
                  <button
                    type="button"
                    disabled={removing}
                    onClick={() => void remove()}
                    className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-[#ff5a3c]/50 bg-[#ff5a3c]/15 text-[13px] font-bold text-[#ffb4a3] transition disabled:opacity-60 [font-family:var(--font-heebo),sans-serif]"
                  >
                    <Trash2 className="size-4" /> {removing ? "מסירים…" : "כן, להסיר"}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmRemove(true)}
                    className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-white/[0.12] bg-white/[0.03] text-[13px] font-semibold text-white/60 transition hover:border-[#ff5a3c]/40 hover:text-[#ffb4a3] [font-family:var(--font-heebo),sans-serif]"
                  >
                    <Trash2 className="size-4" /> הסרת המפתח
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function PrimaryButton({
  children,
  onClick,
  disabled,
  type = "button",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  type?: "button" | "submit";
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] text-[15px] font-extrabold text-[#1a0e08] shadow-[0_14px_34px_-14px_rgba(255,122,69,0.95)] transition hover:brightness-110 disabled:opacity-40 [font-family:var(--font-heebo),sans-serif]"
    >
      {children}
    </button>
  );
}

function BackLink({ onClick, label = "חזרה" }: { onClick: () => void; label?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mx-auto flex items-center gap-1 text-[13px] font-semibold text-white/45 transition hover:text-white [font-family:var(--font-heebo),sans-serif]"
    >
      {label}
      <ArrowLeft className="size-3.5" />
    </button>
  );
}

function MiniStep({ n, title, text, children }: { n: number; title: string; text: string; children: React.ReactNode }) {
  return (
    <div className="academy-card flex items-center gap-3 rounded-2xl border border-white/[0.08] bg-gradient-to-b from-[#16120f] to-[#0c0a09] p-3.5">
      <span className="os-num size-8 shrink-0 rounded-full font-mono text-[12px]" dir="ltr">{n}</span>
      <div className="min-w-0 flex-1 [font-family:var(--font-heebo),sans-serif]">
        <p className="text-[14px] font-bold text-white">{title}</p>
        <p className="text-[12px] leading-relaxed text-white/45">{text}</p>
      </div>
      <div className="hidden shrink-0 sm:block" aria-hidden>
        {children}
      </div>
    </div>
  );
}

function MockBar({ label }: { label: string }) {
  return (
    <div className="w-[150px] overflow-hidden rounded-lg border border-white/10 bg-black/60" dir="ltr">
      <div className="flex items-center gap-1 border-b border-white/[0.06] px-2 py-1">
        <span className="size-1.5 rounded-full bg-[#ff5f57]" />
        <span className="size-1.5 rounded-full bg-[#febc2e]" />
        <span className="size-1.5 rounded-full bg-[#28c840]" />
      </div>
      <p className="truncate px-2 py-1.5 font-mono text-[9px] text-white/55">{label}</p>
    </div>
  );
}

function MockButton({ label }: { label: string }) {
  return (
    <div className="relative w-[150px] rounded-lg border border-white/10 bg-black/60 p-2" dir="ltr">
      <span className="block rounded-md bg-[#8ab4f8] px-2 py-1 text-center text-[10px] font-bold text-[#0b1a33] shadow-[0_0_0_3px_rgba(255,122,69,0.55)]">
        {label}
      </span>
    </div>
  );
}

function MockKey() {
  return (
    <div className="flex w-[150px] items-center gap-1.5 rounded-lg border border-white/10 bg-black/60 px-2 py-1.5" dir="ltr">
      <span className="min-w-0 flex-1 truncate font-mono text-[9px] text-white/55">••••••••••••••••</span>
      <span className="rounded bg-[#ff7a45]/25 px-1 text-[9px] font-bold text-[#ffb08a] ring-2 ring-[#ff7a45]/60">Copy</span>
    </div>
  );
}
