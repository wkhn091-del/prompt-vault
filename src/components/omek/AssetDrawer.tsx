"use client";

import { useEffect, useState } from "react";
import { ExternalLink, GraduationCap, X } from "lucide-react";
import { authFetch } from "@/lib/auth-fetch";
import { MixedBidiText } from "@/lib/mixed-bidi-text";
import {
  KIND_LABELS,
  PROJECT_TYPE_LABELS,
  STAGE_LABELS,
} from "@/lib/omek/taxonomy";
import { AssetCard, type ClientAsset } from "./AssetCard";
import { ACCENTS, type OsAccent } from "./theme";
import { UpgradeCard } from "./UpgradeCard";

/** Direct media only — the app CSP blocks third-party iframes on purpose. */
function isPlayable(url: string): boolean {
  return /\.(mp4|webm|mov|m4v)(\?|$)/i.test(url);
}

/**
 * Detail sheet: tutorial on top (video or SiteForge lesson), and right under
 * it every format/skill linked to it — copyable in one tap.
 */
export function AssetDrawer({
  asset,
  accent = "library",
  onClose,
  onToast,
  onLocked,
}: {
  asset: ClientAsset;
  accent?: OsAccent;
  onClose: () => void;
  onToast: (msg: string, tone?: "ok" | "warn") => void;
  onLocked: (a: ClientAsset) => void;
}) {
  const skin = ACCENTS[accent];
  const [related, setRelated] = useState<ClientAsset[] | null>(null);
  const [full, setFull] = useState<ClientAsset>(asset);

  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const res = await authFetch(`/api/os/asset/${encodeURIComponent(asset.id)}`);
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as { asset: ClientAsset; related: ClientAsset[] };
        if (!alive) return;
        setFull(data.asset);
        setRelated(data.related);
      } catch {
        if (alive) setRelated([]);
      }
    })();
    return () => {
      alive = false;
    };
  }, [asset.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const academyHref = full.academyPath
    ? `/go/academy?next=${encodeURIComponent(full.academyPath)}`
    : null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={full.title}
      onClick={onClose}
    >
      <div
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
        className={`flex max-h-[92svh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border ${skin.borderSoft} bg-[#0a0b0c] shadow-[0_-20px_80px_rgba(0,0,0,0.65)] sm:rounded-3xl`}
      >
        <div className="flex items-start gap-3 border-b border-white/[0.08] px-4 py-3.5 sm:px-6">
          <div className="min-w-0 flex-1">
            <p className={`font-mono text-[10px] uppercase tracking-[0.18em] ${skin.textSoft}`}>
              {KIND_LABELS[full.kind]} · {full.category}
            </p>
            <h2 className="mt-1 text-[18px] font-extrabold leading-snug text-white [font-family:var(--font-heebo),sans-serif] sm:text-[21px]">
              <MixedBidiText text={full.title} />
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex size-9 shrink-0 items-center justify-center rounded-full border border-white/[0.12] text-white/55 hover:text-white"
            aria-label="סגירה"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
          {full.locked ? (
            <UpgradeCard required={full.access} />
          ) : full.kind === "video" ? (
            <div className="overflow-hidden rounded-[18px] border border-white/[0.08] bg-black">
              {full.videoUrl && isPlayable(full.videoUrl) ? (
                <video
                  src={full.videoUrl}
                  controls
                  playsInline
                  preload="metadata"
                  className="aspect-video w-full bg-black"
                />
              ) : (
                <div className={`relative flex aspect-video w-full flex-col items-center justify-center gap-3 bg-[radial-gradient(ellipse_70%_60%_at_50%_0%,rgba(56,229,255,0.12),transparent_60%)] p-6 text-center`}>
                  <GraduationCap className={`size-9 ${skin.text}`} aria-hidden />
                  <p className="max-w-md text-[14px] leading-relaxed text-white/65 [font-family:var(--font-heebo),sans-serif]">
                    השיעור המלא נמצא באקדמיית SiteForge, עם המשימות והמבחן. החומרים להעתקה מחכים כאן למטה.
                  </p>
                  {full.videoUrl && (
                    <a
                      href={full.videoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-white/75 underline-offset-4 hover:underline"
                    >
                      <ExternalLink className="size-3.5" /> פתיחת הסרטון
                    </a>
                  )}
                </div>
              )}
            </div>
          ) : null}

          {!full.locked && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {academyHref && (
                <a
                  href={academyHref}
                  className={`inline-flex min-h-[42px] items-center gap-2 rounded-full px-5 text-[13px] font-bold ${skin.solid}`}
                >
                  <GraduationCap className="size-4" /> לשיעור ב־SiteForge
                </a>
              )}
              {full.href && (
                <a
                  href={full.href}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-white/[0.12] px-5 text-[13px] font-semibold text-white/75 hover:text-white"
                >
                  <ExternalLink className="size-4" /> מקור
                </a>
              )}
            </div>
          )}

          <p className="mt-5 text-[14px] leading-relaxed text-white/60 [font-family:var(--font-heebo),sans-serif]">
            {full.summary}
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {full.projectTypes.map((p) => (
              <span key={p} className="rounded-full border border-white/[0.1] px-2.5 py-1 text-[11px] text-white/55">
                {PROJECT_TYPE_LABELS[p]}
              </span>
            ))}
            {full.stages.map((s) => (
              <span key={s} className="rounded-full bg-white/[0.05] px-2.5 py-1 text-[11px] text-white/45">
                {STAGE_LABELS[s]}
              </span>
            ))}
          </div>

          <div className="mt-8">
            <div className="mb-3 flex items-end justify-between border-b border-white/[0.08] pb-2">
              <h3 className="text-[16px] font-extrabold text-white [font-family:var(--font-heebo),sans-serif]">
                {full.kind === "video" ? "הפורמטים והסקילים של השיעור" : "מחובר לזה"}
              </h3>
              <span className="font-mono text-[10px] text-white/30">{related?.length ?? "…"}</span>
            </div>
            {related === null ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {[0, 1].map((i) => (
                  <div key={i} className="h-36 animate-pulse rounded-[20px] border border-white/[0.06] bg-white/[0.02]" />
                ))}
              </div>
            ) : related.length === 0 ? (
              <p className="text-[13px] text-white/40 [font-family:var(--font-heebo),sans-serif]">
                עוד לא חוברו חומרים. אפשר לחבר מפאנל הניהול.
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {related.map((r) => (
                  <AssetCard
                    key={r.id}
                    asset={r}
                    accent={accent}
                    onToast={onToast}
                    onLocked={onLocked}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
