"use client";

import { useState } from "react";
import { Check, ChevronDown, ClipboardPaste, Copy, ExternalLink } from "lucide-react";
import type { SubscriptionTarget } from "@/lib/omek/ai/model-options";
import { copyPlainText } from "./protected-copy";

const TARGETS: Record<SubscriptionTarget, { name: string; open: (q: string) => string; prefill: boolean }> = {
  claude: { name: "Claude", open: (q) => `https://claude.ai/new${q ? `?q=${q}` : ""}`, prefill: true },
  chatgpt: { name: "ChatGPT", open: (q) => `https://chatgpt.com/${q ? `?q=${q}` : ""}`, prefill: true },
  gemini: { name: "Gemini", open: () => "https://gemini.google.com/app", prefill: false },
};

/** Long packages break the ?q= link; past this the tab opens empty and the user pastes. */
const MAX_PREFILL = 7000;

/**
 * Subscription mode: the full turn (instructions, brand kit, history, request) is
 * copied to the user's own Claude / ChatGPT / Gemini, and the answer is pasted back.
 */
export function HandoffCard({
  pkg,
  target,
  disabled,
  onAnswer,
}: {
  pkg: string;
  target: SubscriptionTarget;
  disabled: boolean;
  onAnswer: (text: string) => void;
}) {
  const t = TARGETS[target];
  const [copied, setCopied] = useState<"none" | "ok" | "fail">("none");
  const [answer, setAnswer] = useState("");
  const [show, setShow] = useState(false);
  const encoded = encodeURIComponent(pkg);
  const prefilled = t.prefill && encoded.length <= MAX_PREFILL;

  async function copyAndOpen() {
    // Clipboard first, while this tab still has focus; then the new tab.
    const copying = copyPlainText(pkg);
    window.open(t.open(prefilled ? encoded : ""), "_blank", "noopener,noreferrer");
    setCopied((await copying) ? "ok" : "fail");
  }

  async function copyOnly() {
    setCopied((await copyPlainText(pkg)) ? "ok" : "fail");
  }

  return (
    <div data-msg="model" className="os-fade scroll-mt-28 rounded-2xl border border-[#ff7a45]/25 bg-[#ff7a45]/[0.05] p-4 [font-family:var(--font-heebo),sans-serif]">
      <p className="text-[14px] font-extrabold text-white">הבקשה ארוזה ל-{t.name} שלך</p>
      <p className="mt-1 text-[12.5px] leading-relaxed text-white/60">
        {prefilled
          ? `הכל כבר בפנים: ההנחיות, ערכת המותג, השיחה והבקשה. לוחצים, ${t.name} נפתח עם הטקסט, ושולחים.`
          : `הכל כבר בפנים: ההנחיות, ערכת המותג, השיחה והבקשה. לוחצים, ${t.name} נפתח, מדביקים (Ctrl+V) ושולחים.`}
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void copyAndOpen()}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] px-4 text-[13px] font-extrabold text-[#1a0e08] transition hover:brightness-110"
        >
          <ExternalLink className="size-4" /> העתק ופתח ב-{t.name}
        </button>
        <button
          type="button"
          onClick={() => void copyOnly()}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/[0.14] px-3.5 text-[12.5px] font-semibold text-white/75 transition hover:text-white"
        >
          {copied === "ok" ? <Check className="size-4 text-emerald-300" /> : <Copy className="size-4" />} העתקה בלבד
        </button>
        <button
          type="button"
          onClick={() => setShow((v) => !v)}
          className="inline-flex h-10 items-center gap-1 rounded-xl px-2.5 text-[12px] text-white/45 transition hover:text-white/80"
          aria-expanded={show}
        >
          מה נשלח? <ChevronDown className={`size-3.5 transition ${show ? "rotate-180" : ""}`} />
        </button>
      </div>
      {copied === "ok" && <p className="mt-2 text-[12px] text-emerald-300">הועתק. אם הטקסט לא מופיע שם, הדביקו עם Ctrl+V.</p>}
      {copied === "fail" && <p className="mt-2 text-[12px] text-[#ffb08a]">הדפדפן חסם את ההעתקה. פתחו את «מה נשלח?» והעתיקו ידנית.</p>}
      {show && (
        <pre dir="ltr" className="mt-3 max-h-56 overflow-auto whitespace-pre-wrap rounded-xl border border-white/[0.08] bg-black/50 p-3 text-[11.5px] leading-relaxed text-white/60 select-text">
          {pkg}
        </pre>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          onAnswer(answer);
        }}
        className="mt-4 space-y-2"
      >
        <label className="block text-[12.5px] font-semibold text-white/70" htmlFor="handoff-answer">
          הדבק כאן את התשובה שקיבלת
        </label>
        <textarea
          id="handoff-answer"
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          rows={4}
          dir="auto"
          placeholder={`מעתיקים את כל התשובה מ-${t.name} ומדביקים כאן`}
          className="w-full resize-y rounded-xl border border-white/[0.12] bg-black/50 px-3 py-2.5 text-[13.5px] leading-relaxed text-white outline-none placeholder:text-white/25 focus:border-[#ff7a45]/55"
        />
        <button
          type="submit"
          disabled={disabled || !answer.trim()}
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#ff7a45]/45 bg-[#ff7a45]/[0.1] px-4 text-[13px] font-bold text-[#ffd2b8] transition hover:bg-[#ff7a45]/[0.18] disabled:opacity-40"
        >
          <ClipboardPaste className="size-4" /> הכנסה לשיחה
        </button>
      </form>
    </div>
  );
}
