"use client";

import { useState } from "react";
import {
  ArrowUpRight,
  Check,
  Copy,
  FileText,
  Lock,
  PlayCircle,
  Sparkles,
  Wrench,
} from "lucide-react";
import { MixedBidiText } from "@/lib/mixed-bidi-text";
import {
  KIND_LABELS,
  PROJECT_TYPE_LABELS,
  STAGE_LABELS,
  TIER_LABELS,
} from "@/lib/omek/taxonomy";
import type { AssetKind, VaultAsset } from "@/lib/omek/types";
import { copyProtectedAsset } from "./protected-copy";
import { ACCENTS, type OsAccent } from "./theme";

export type ClientAsset = VaultAsset & { locked: boolean };

const LOCKED_BTN = "border border-[#d4af7a]/35 bg-[#d4af7a]/[0.08] text-[#f0d9a8] hover:bg-[#d4af7a]/[0.14]";

const KIND_ICON: Record<AssetKind, typeof FileText> = {
  format: FileText,
  skill: Wrench,
  video: PlayCircle,
  template: Sparkles,
};

/**
 * Library card. Prompt text is never rendered — copy fetches it from the
 * server for allowed tiers and writes it straight to the clipboard.
 */
export function AssetCard({
  asset,
  accent = "library",
  onOpen,
  onToast,
  onLocked,
}: {
  asset: ClientAsset;
  accent?: OsAccent;
  onOpen?: (a: ClientAsset) => void;
  onToast: (msg: string, tone?: "ok" | "warn") => void;
  onLocked: (a: ClientAsset) => void;
}) {
  const skin = ACCENTS[accent];
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const Icon = KIND_ICON[asset.kind];

  async function copy() {
    if (asset.locked) return onLocked(asset);
    setBusy(true);
    const res = await copyProtectedAsset(asset.id);
    setBusy(false);
    if (res.ok) {
      setCopied(true);
      onToast("הועתק ללוח");
      window.setTimeout(() => setCopied(false), 1600);
      return;
    }
    if (res.reason === "locked") return onLocked(asset);
    onToast(
      res.reason === "signin"
        ? "צריך להתחבר כדי להעתיק"
        : res.reason === "clipboard"
          ? "הדפדפן חסם העתקה, נסו שוב"
          : "לא הצלחנו להעתיק כרגע",
      "warn",
    );
  }

  return (
    <article
      className={`${skin.card} group relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-white/[0.1] px-4 py-4 sm:rounded-[22px] sm:px-5 sm:py-5`}
    >
      <div className="flex min-w-0 items-start gap-3">
        <div className="min-w-0 flex-1" dir="rtl">
          <div className="mb-2 flex min-w-0 items-center justify-between gap-2">
            <span className="inline-flex shrink-0 items-center gap-1.5 text-[11px] font-semibold text-[#ff7a45]/85 [font-family:var(--font-heebo),sans-serif]">
              <Icon className="size-3" aria-hidden />
              {KIND_LABELS[asset.kind]}
            </span>
            {asset.access !== "free" && (
              <span
                className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold [font-family:var(--font-heebo),sans-serif] ${
                  asset.locked
                    ? "border-[#d4af7a]/35 bg-[#d4af7a]/[0.08] text-[#f0d9a8]/90"
                    : "border-white/[0.1] bg-white/[0.03] text-white/45"
                }`}
              >
                {asset.locked && <Lock className="size-2.5" aria-hidden />}
                {TIER_LABELS[asset.access]}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => onOpen?.(asset)}
            className="block w-full text-right"
          >
            <h3 className="text-[16px] font-extrabold leading-snug tracking-tight text-white break-words [font-family:var(--font-heebo),sans-serif] sm:text-[18px]">
              <MixedBidiText text={asset.title} />
            </h3>
          </button>
          {asset.category && (
            <p className="mt-0.5 truncate text-[11px] text-white/30 [font-family:var(--font-heebo),sans-serif]">
              {asset.category}
            </p>
          )}
        </div>
        {asset.href && !asset.locked ? (
          <a
            href={asset.href}
            target="_blank"
            rel="noreferrer"
            className="flex size-9 shrink-0 items-center justify-center rounded-full border border-[#ff7a45]/25 text-[#ff9a6c] transition hover:border-[#ff7a45]/50 hover:bg-[#ff7a45]/10"
            aria-label={`פתיחת ${asset.title}`}
          >
            <ArrowUpRight className="size-3.5" />
          </a>
        ) : null}
      </div>

      <p
        className="mt-2.5 line-clamp-3 text-[13px] leading-relaxed text-white/50 [font-family:var(--font-heebo),sans-serif]"
        dir="rtl"
      >
        <MixedBidiText text={asset.summary} />
      </p>

      {(asset.projectTypes.length > 0 || asset.stages.length > 0) && (
        <div className="mt-3 flex flex-wrap gap-1.5" dir="rtl">
          {asset.projectTypes.slice(0, 2).map((p) => (
            <span key={p} className="rounded-full border border-[#ff7a45]/15 bg-[#ff7a45]/[0.05] px-2 py-0.5 text-[10px] text-[#ffb08a]/75 [font-family:var(--font-heebo),sans-serif]">
              {PROJECT_TYPE_LABELS[p]}
            </span>
          ))}
          {asset.stages.slice(0, 2).map((s) => (
            <span key={s} className="rounded-full bg-white/[0.04] px-2 py-0.5 text-[10px] text-white/40 [font-family:var(--font-heebo),sans-serif]">
              {STAGE_LABELS[s]}
            </span>
          ))}
        </div>
      )}

      <div className="mt-auto flex flex-wrap items-center gap-2 pt-4" dir="rtl">
        {asset.kind === "video" ? (
          <button
            type="button"
            onClick={() => (asset.locked ? onLocked(asset) : onOpen?.(asset))}
            className={`inline-flex min-h-[42px] min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-[13px] font-bold transition [font-family:var(--font-heebo),sans-serif] ${
              asset.locked ? LOCKED_BTN : skin.solid
            }`}
          >
            {asset.locked ? <Lock className="size-3.5" /> : <PlayCircle className="size-3.5" />}
            {asset.locked ? `נפתח ב־${TIER_LABELS[asset.access]}` : "צפייה וחומרים"}
          </button>
        ) : asset.copyable ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => void copy()}
            className={`inline-flex min-h-[42px] min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-[13px] font-bold transition disabled:opacity-60 [font-family:var(--font-heebo),sans-serif] ${
              asset.locked ? LOCKED_BTN : skin.solid
            }`}
          >
            {asset.locked ? (
              <Lock className="size-3.5" />
            ) : copied ? (
              <Check className="size-3.5" />
            ) : (
              <Copy className="size-3.5" />
            )}
            {asset.locked ? `נפתח ב־${TIER_LABELS[asset.access]}` : copied ? "הועתק" : "העתקה חכמה"}
          </button>
        ) : (
          <span className="text-[12px] text-white/35 [font-family:var(--font-heebo),sans-serif]">
            {asset.href ? "קישור חיצוני" : "בלי טקסט להעתקה"}
          </span>
        )}
        {onOpen && asset.kind !== "video" && (
          <button
            type="button"
            onClick={() => onOpen(asset)}
            className="inline-flex min-h-[42px] shrink-0 items-center gap-1 rounded-xl px-2.5 text-[12px] font-semibold text-[#ff9a6c] transition hover:text-[#ffb08a] [font-family:var(--font-heebo),sans-serif]"
          >
            פרטים
            <ArrowUpRight className="size-3.5 -rotate-90 transition group-hover:-translate-x-0.5" aria-hidden />
          </button>
        )}
      </div>
    </article>
  );
}
