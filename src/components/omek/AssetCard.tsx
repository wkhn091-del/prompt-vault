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
      className={`${skin.card} group relative flex min-w-0 flex-col overflow-hidden rounded-[20px] border border-white/[0.09] bg-[#0b0c0a] px-5 py-4`}
    >
      <div className="flex min-w-0 items-start gap-3">
        <div className="min-w-0 flex-1" dir="rtl">
          <div className="mb-1.5 flex flex-wrap items-center gap-1.5" dir="ltr">
            <span className={`inline-flex items-center gap-1 rounded-[6px] border ${skin.borderSoft} ${skin.bgSoft} px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.14em] ${skin.textSoft}`}>
              <Icon className="size-2.5" aria-hidden />
              {KIND_LABELS[asset.kind]}
            </span>
            {asset.access !== "free" && (
              <span
                className={`inline-flex items-center gap-1 rounded-[6px] border px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.14em] ${
                  asset.locked
                    ? "border-[#d4af7a]/35 bg-[#d4af7a]/10 text-[#f0d9a8]/80"
                    : "border-white/15 bg-white/[0.04] text-white/45"
                }`}
              >
                {asset.locked && <Lock className="size-2.5" aria-hidden />}
                {TIER_LABELS[asset.access]}
              </span>
            )}
            <span className={`h-px min-w-[1rem] flex-1 bg-gradient-to-r ${accent === "forge" ? "from-[#c8f542]/35" : accent === "studio" ? "from-[#ff7a45]/35" : "from-[#38e5ff]/35"} to-transparent`} />
          </div>
          <button
            type="button"
            onClick={() => onOpen?.(asset)}
            className="block w-full text-right"
          >
            <h3 className="text-[16px] font-semibold leading-snug tracking-tight text-white break-words [font-family:var(--font-heebo),sans-serif] group-hover:text-white">
              <MixedBidiText text={asset.title} />
            </h3>
          </button>
          <p className="mt-0.5 truncate font-mono text-[10px] text-white/30 [direction:rtl]">
            {asset.category}
          </p>
        </div>
        {asset.href && !asset.locked ? (
          <a
            href={asset.href}
            target="_blank"
            rel="noreferrer"
            className={`flex size-8 shrink-0 items-center justify-center rounded-full border ${skin.borderSoft} ${skin.textSoft} transition hover:bg-white/[0.06]`}
            aria-label={`פתיחת ${asset.title}`}
          >
            <ArrowUpRight className="size-3.5" />
          </a>
        ) : null}
      </div>

      <p
        className="mt-3 line-clamp-3 text-[13px] leading-relaxed text-white/50 [font-family:var(--font-heebo),sans-serif]"
        dir="rtl"
      >
        {asset.summary}
      </p>

      <div className="mt-3 flex flex-wrap gap-1" dir="rtl">
        {asset.projectTypes.slice(0, 2).map((p) => (
          <span key={p} className="rounded-full border border-white/[0.08] px-2 py-0.5 text-[10px] text-white/45 [font-family:var(--font-heebo),sans-serif]">
            {PROJECT_TYPE_LABELS[p]}
          </span>
        ))}
        {asset.stages.slice(0, 2).map((s) => (
          <span key={s} className="rounded-full bg-white/[0.04] px-2 py-0.5 text-[10px] text-white/40 [font-family:var(--font-heebo),sans-serif]">
            {STAGE_LABELS[s]}
          </span>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2" dir="rtl">
        {asset.kind === "video" ? (
          <button
            type="button"
            onClick={() => (asset.locked ? onLocked(asset) : onOpen?.(asset))}
            className={`inline-flex min-h-[38px] min-w-0 flex-1 items-center justify-center gap-1.5 rounded-[10px] px-3 text-[12px] font-bold transition ${skin.solid}`}
          >
            {asset.locked ? <Lock className="size-3.5" /> : <PlayCircle className="size-3.5" />}
            {asset.locked ? "נעול" : "צפייה וחומרים"}
          </button>
        ) : asset.copyable ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => void copy()}
            className={`inline-flex min-h-[38px] min-w-0 flex-1 items-center justify-center gap-1.5 rounded-[10px] px-3 text-[12px] font-bold transition disabled:opacity-60 ${
              asset.locked
                ? "border border-[#d4af7a]/35 bg-[#d4af7a]/10 text-[#f0d9a8]"
                : skin.solid
            }`}
          >
            {asset.locked ? (
              <Lock className="size-3.5" />
            ) : copied ? (
              <Check className="size-3.5" />
            ) : (
              <Copy className="size-3.5" />
            )}
            {asset.locked ? `נפתח ב־${TIER_LABELS[asset.access]}` : copied ? "הועתק" : "העתקה"}
          </button>
        ) : (
          <span className="text-[11px] text-white/35 [font-family:var(--font-heebo),sans-serif]">
            {asset.href ? "קישור חיצוני" : "בלי טקסט להעתקה"}
          </span>
        )}
        {onOpen && asset.kind !== "video" && (
          <button
            type="button"
            onClick={() => onOpen(asset)}
            className="inline-flex min-h-[38px] shrink-0 items-center rounded-[10px] border border-white/[0.12] bg-white/[0.04] px-3 text-[11px] font-semibold text-white/70 transition hover:text-white [font-family:var(--font-heebo),sans-serif]"
          >
            פרטים
          </button>
        )}
      </div>
    </article>
  );
}
