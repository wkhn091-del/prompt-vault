"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Sparkles, X } from "lucide-react";
import { detectStandardKind, gradeFormat, STANDARDS, type StandardKind } from "@/lib/omek/standard";

const F = "[font-family:var(--font-heebo),sans-serif]";

/**
 * Shows how close a finished format or skill is to the "10 standard" for its
 * kind, with each pillar ticked in, and one button that asks the AI to
 * complete exactly what is missing.
 */
export function TenMeter({ text, hint, onImprove }: { text: string; hint?: string; onImprove?: (prompt: string) => void }) {
  const kind: StandardKind = useMemo(() => {
    const fm = text.match(/^---[\s\S]*?\nkind:\s*([a-z]+)/i)?.[1]?.toLowerCase();
    if (fm && fm in STANDARDS) return fm as StandardKind;
    return detectStandardKind(`${hint ?? ""}\n${text}`, "other");
  }, [text, hint]);
  const grade = useMemo(() => gradeFormat(text, kind), [text, kind]);
  const [shown, setShown] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(grade.score));
    return () => cancelAnimationFrame(id);
  }, [grade.score]);

  const perfect = grade.score >= 10;
  const label = STANDARDS[kind].label;
  const improve = () =>
    onImprove?.(
      `תעלה את ה${label} לרמת 10. תשלים בדיוק את מה שחסר, כל אחד בסעיף משלו עם ערכים מדויקים: ${grade.missing.join(", ")}. החזר את הגרסה המלאה.`,
    );

  return (
    <div className={`border-t border-[#ff7a45]/12 px-4 py-3 ${F}`} dir="rtl">
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex w-full items-center gap-3 text-right" aria-expanded={open}>
        <span className={`os-num size-9 shrink-0 rounded-xl text-[13px] font-extrabold ${perfect ? "!border-[#e8c87a]/60 !text-[#ffe2a8]" : ""}`}>
          {grade.score.toLocaleString("he-IL", { maximumFractionDigits: 1 })}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center justify-between text-[12px]">
            <span className="font-semibold text-white/80">{perfect ? `${label} ברמת 10` : `סטנדרט 10 ל${label}`}</span>
            <span className="text-white/40">{grade.pillars.filter((p) => p.ok).length} מתוך {grade.pillars.length}</span>
          </span>
          <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
            <span
              className={`os-ten-fill block h-full rounded-full ${perfect ? "bg-gradient-to-l from-[#ffe2a8] to-[#e8a84a]" : "bg-gradient-to-l from-[#ffb35c] to-[#ff7a45]"}`}
              style={{ transform: `scaleX(${shown / 10})` }}
            />
          </span>
        </span>
      </button>

      {open && (
        <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
          {grade.pillars.map((p, i) => (
            <li key={p.code} className="os-tick flex items-center gap-2 text-[12px]" style={{ ["--i" as string]: i }}>
              {p.ok ? <Check className="size-3.5 shrink-0 text-[#7be0a0]" /> : <X className="size-3.5 shrink-0 text-[#ff8a7a]" />}
              <span className={p.ok ? "text-white/70" : "text-white/90"}>{p.label}</span>
            </li>
          ))}
        </ul>
      )}

      {!perfect && onImprove && (
        <button
          type="button"
          onClick={improve}
          className="mt-3 inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-[#ffb35c]/35 bg-[#ff7a45]/[0.08] px-3 text-[13px] font-bold text-[#ffd2b0] transition hover:bg-[#ff7a45]/[0.16]"
        >
          <Sparkles className="size-4" />
          להשלים לרמת 10 ({grade.missing.length} חסרים)
        </button>
      )}
    </div>
  );
}
