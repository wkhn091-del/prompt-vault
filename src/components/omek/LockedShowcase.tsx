"use client";

import { Check, ClipboardCheck, Lock, MessagesSquare, Sparkles, Wand2 } from "lucide-react";
import { TIER_LABELS } from "@/lib/omek/taxonomy";
import type { AccessTier } from "@/lib/omek/types";
import { UpgradeCard } from "./UpgradeCard";

type PreviewKind = "demo" | "gate" | "kit";

/**
 * A locked area that still feels full: the upgrade card beside a soft,
 * non-interactive preview of what the plan opens. Nothing real is shown.
 */
export function LockedShowcase({
  required,
  title,
  preview,
}: {
  required: AccessTier;
  title?: string;
  preview: PreviewKind;
}) {
  const tier = required === "admin" || required === "free" ? "pro" : required;
  return (
    <div className="os-fade grid items-stretch gap-5 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]" dir="rtl">
      <div className="min-w-0 [&>div]:h-full">
        <UpgradeCard required={tier} title={title} />
      </div>
      <div className="os-panel relative min-h-[320px] overflow-hidden rounded-[24px]" aria-hidden>
        <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-[radial-gradient(ellipse_70%_100%_at_20%_0%,rgba(255,122,69,0.18),transparent_70%)]" />
        <div className="relative flex items-center justify-between border-b border-[#ff7a45]/12 px-5 py-3">
          <p className="text-[11px] font-semibold text-[#ff9a6c]/90 [font-family:var(--font-heebo),sans-serif]">תצוגה מקדימה</p>
          <span className="inline-flex items-center gap-1 rounded-full border border-[#d4af7a]/30 bg-[#d4af7a]/[0.08] px-2.5 py-1 text-[10px] font-semibold text-[#f0d9a8] [font-family:var(--font-heebo),sans-serif]">
            <Lock className="size-3" /> נפתח ב־{TIER_LABELS[tier]}
          </span>
        </div>
        <div className="pointer-events-none relative select-none p-5">
          {preview === "demo" && <DemoPreview />}
          {preview === "gate" && <GatePreview />}
          {preview === "kit" && <KitPreview />}
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-[#0c0a09] via-[#0c0a09]/85 to-transparent backdrop-blur-[2px]" />
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="mb-1 text-[10px] text-white/40 [font-family:var(--font-heebo),sans-serif]">{label}</p>
      <p className="truncate rounded-lg border border-[#ff7a45]/15 bg-black/40 px-3 py-2 text-[12px] text-white/75 [font-family:var(--font-heebo),sans-serif]">
        {value}
      </p>
    </div>
  );
}

function DemoPreview() {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-[14px] font-extrabold text-white [font-family:var(--font-heebo),sans-serif]">
        <Wand2 className="size-4 text-[#ff9a6c]" /> דמו ללקוח מתוך הליד
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <Field label="שם העסק" value="קליניקת לוטוס" />
        <Field label="תחום" value="אסתטיקה רפואית" />
        <Field label="עיר" value="טבריה" />
        <Field label="מה מבדל" value="רופאה מומחית, 15 שנה" />
      </div>
      <div className="flex gap-2">
        {["דף נחיתה", "אתר עסקי", "מכירות"].map((t, i) => (
          <span
            key={t}
            className={`rounded-lg px-3 py-1.5 text-[11px] font-bold [font-family:var(--font-heebo),sans-serif] ${
              i === 0 ? "bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] text-[#1a0e08]" : "border border-white/10 text-white/45"
            }`}
          >
            {t}
          </span>
        ))}
      </div>
      <div className="rounded-xl border border-white/[0.07] bg-black/30 p-3">
        <div className="mb-2 flex gap-1.5">
          {["פרומפט־על", "קובץ חוקים", "סקיל", "מוכן למכור"].map((t, i) => (
            <span key={t} className={`rounded-md px-2 py-1 text-[10px] font-bold [font-family:var(--font-heebo),sans-serif] ${i === 0 ? "bg-[#ff7a45]/20 text-[#ffb08a]" : "text-white/35"}`}>
              {t}
            </span>
          ))}
        </div>
        {[92, 78, 85, 64, 72].map((w, i) => (
          <div key={i} className="mt-1.5 h-2 rounded-full bg-white/[0.07]" style={{ width: `${w}%` }} />
        ))}
      </div>
    </div>
  );
}

function GatePreview() {
  const items = ["נבדק בטלפון אמיתי", "אין גלילה לצדדים ב־375px", "טופס מגיע ליעד", "וואטסאפ עם הודעה מוכנה", "אין מפתחות בקוד"];
  return (
    <div className="grid items-center gap-5 sm:grid-cols-[120px_minmax(0,1fr)]">
      <div className="relative mx-auto size-[120px]">
        <svg viewBox="0 0 120 120" className="size-full -rotate-90">
          <circle cx="60" cy="60" r="50" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="10" />
          <circle cx="60" cy="60" r="50" fill="none" stroke="url(#lsg)" strokeWidth="10" strokeLinecap="round" strokeDasharray={`${0.92 * 314} 314`} />
          <defs>
            <linearGradient id="lsg" x1="0" x2="1">
              <stop offset="0" stopColor="#ff7a45" />
              <stop offset="1" stopColor="#ffb35c" />
            </linearGradient>
          </defs>
        </svg>
        <span className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[28px] font-extrabold text-white [font-family:var(--font-heebo),sans-serif]">92</span>
          <span className="text-[10px] text-white/40 [font-family:var(--font-heebo),sans-serif]">מוכן למכור</span>
        </span>
      </div>
      <ul className="space-y-1.5">
        {items.map((t) => (
          <li key={t} className="flex items-center gap-2 rounded-lg border border-white/[0.06] bg-black/25 px-3 py-2 text-[12px] text-white/70 [font-family:var(--font-heebo),sans-serif]">
            <span className="os-num size-5 shrink-0 rounded-md"><Check className="size-3" /></span>
            {t}
          </li>
        ))}
      </ul>
      <div className="flex items-center gap-2 text-[12px] text-white/45 sm:col-span-2 [font-family:var(--font-heebo),sans-serif]">
        <ClipboardCheck className="size-4 text-[#ff9a6c]" /> שער בדיקה לפני כל שיחת זום
      </div>
    </div>
  );
}

function KitPreview() {
  const cards = [
    ["״זה יקר לי״", "מבינה. בוא נבדוק כמה פניות בחודש צריך כדי שזה יחזיר את עצמו…"],
    ["״אני צריך לחשוב על זה״", "בטח. מה הדבר האחד שאם נסגור אותו, יהיה לך קל להחליט?"],
  ];
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-[14px] font-extrabold text-white [font-family:var(--font-heebo),sans-serif]">
        <MessagesSquare className="size-4 text-[#ff9a6c]" /> ערכת סגירה ושיווק
      </div>
      <div className="grid gap-2.5 sm:grid-cols-2">
        {cards.map(([q, a]) => (
          <div key={q} className="rounded-xl border border-white/[0.08] bg-gradient-to-b from-[#16120f] to-[#0c0a09] p-3.5">
            <p className="text-[10px] font-semibold text-[#ff7a45]/80 [font-family:var(--font-heebo),sans-serif]">הלקוח אומר</p>
            <p className="mt-1 text-[15px] font-extrabold text-white [font-family:var(--font-heebo),sans-serif]">{q}</p>
            <p className="mt-2 text-[12px] leading-relaxed text-white/50 [font-family:var(--font-heebo),sans-serif]">{a}</p>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-2 rounded-xl border border-white/[0.07] bg-black/30 px-3 py-2.5 text-[12px] text-white/55 [font-family:var(--font-heebo),sans-serif]">
        <Sparkles className="size-4 shrink-0 text-[#ff9a6c]" /> תסריט שיחה, רילס לפני/אחרי והצעת מחיר
      </div>
    </div>
  );
}
