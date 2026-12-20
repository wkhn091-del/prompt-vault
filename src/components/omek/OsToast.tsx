"use client";

import { useEffect } from "react";

/** Same pill toast as /tools, accent-aware. */
export function OsToast({
  message,
  onDone,
  tone = "ok",
}: {
  message: string | null;
  onDone: () => void;
  tone?: "ok" | "warn";
}) {
  useEffect(() => {
    if (!message) return;
    const t = window.setTimeout(onDone, 1900);
    return () => window.clearTimeout(t);
  }, [message, onDone]);
  if (!message) return null;
  return (
    <div
      role="status"
      dir="rtl"
      className={`animate-toast-in fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] left-1/2 z-[90] -translate-x-1/2 rounded-full px-5 py-2.5 text-[13px] font-bold shadow-[0_12px_40px_rgba(0,0,0,0.5)] lg:bottom-6 [font-family:var(--font-heebo),sans-serif] ${
        tone === "ok" ? "bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] text-[#1a0e08] shadow-[0_8px_24px_-12px_rgba(255,122,69,0.85)]" : "border border-[#ffb35c]/40 bg-[#1a120c]/95 text-[#ffd2a8] backdrop-blur-xl"
      }`}
    >
      {message}
    </div>
  );
}
