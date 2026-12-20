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
      className="os-fade fixed inset-0 z-[80] flex items-end justify-center bg-[#070605]/80 backdrop-blur-md sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={full.title}
      onClick={onClose}
    >
      <div
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
        className="os-panel relative flex max-h-[92svh] w-full max-w-3xl flex-col overflow-hidden rounded-t-[28px] border-[#ff7a45]/15 sm:rounded-[28px]"
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-[radial-gradient(ellipse_70%_100%_at_80%_0%,rgba(255,122,69,0.16),transparent_70%)]" aria-hidden />
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-white/15 sm:hidden" aria-hidden />
        <div className="relative flex items-start gap-3 border-b border-[#ff7a45]/12 px-4 py-3.5 sm:px-6 sm:py-5">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold text-[#ff9a6c]/90 [font-family:var(--font-heebo),sans-serif]">
              {KIND_LABELS[full.kind]}{full.category ? ` · ${full.category}` : ""}
            </p>
            <h2 className="mt-1 text-[19px] font-extrabold leading-snug tracking-tight text-white [font-family:var(--font-heebo),sans-serif] sm:text-[24px]">
              <MixedBidiText text={full.title} />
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

        <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-6">
          {full.locked ? (
            <UpgradeCard required={full.access} />
          ) : full.kind === "video" ? (
            <div className="overflow-hidden rounded-[20px] border border-[#ff7a45]/15 bg-black shadow-[0_20px_50px_-30px_rgba(255,122,69,0.5)]">
              {full.videoUrl && isPlayable(full.videoUrl) ? (
                <video
                  src={full.videoUrl}
                  controls
                  playsInline
                  preload="metadata"
                  className="aspect-video w-full bg-black"
                />
              ) : (
                <div className={`relative flex aspect-video w-full flex-col items-center justify-center gap-3 bg-[radial-gradient(ellipse_70%_60%_at_50%_0%,rgba(255,122,69,0.12),transparent_60%)] p-6 text-center`}>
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
                  className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-5 text-[13px] font-bold transition ${skin.solid}`}
                >
                  <GraduationCap className="size-4" /> לשיעור ב־SiteForge
                </a>
              )}
              {full.href && (
                <a
                  href={full.href}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/[0.12] bg-white/[0.03] px-5 text-[13px] font-semibold text-white/75 transition hover:border-[#ff7a45]/35 hover:text-white"
                >
                  <ExternalLink className="size-4" /> מקור
                </a>
              )}
            </div>
          )}

          <p className="mt-5 text-[14px] leading-relaxed text-white/60 [font-family:var(--font-heebo),sans-serif] sm:text-[15px]">
            <MixedBidiText text={full.summary} />
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {full.projectTypes.map((p) => (
              <span key={p} className="rounded-full border border-[#ff7a45]/15 bg-[#ff7a45]/[0.05] px-2.5 py-1 text-[11px] text-[#ffb08a]/80 [font-family:var(--font-heebo),sans-serif]">
                {PROJECT_TYPE_LABELS[p]}
              </span>
            ))}
            {full.stages.map((s) => (
              <span key={s} className="rounded-full bg-white/[0.05] px-2.5 py-1 text-[11px] text-white/45 [font-family:var(--font-heebo),sans-serif]">
                {STAGE_LABELS[s]}
              </span>
            ))}
          </div>

          <div className="mt-8">
            <div className="mb-3 flex items-end justify-between border-b border-[#ff7a45]/12 pb-2">
              <h3 className="text-[16px] font-extrabold text-white [font-family:var(--font-heebo),sans-serif]">
                {full.kind === "video" ? "הפורמטים והסקילים של השיעור" : "מחובר לזה"}
              </h3>
              <span className="text-[12px] text-white/35 [font-family:var(--font-heebo),sans-serif]">{related?.length ?? "…"}</span>
            </div>
            {related === null ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {[0, 1].map((i) => (
                  <div key={i} className="h-36 animate-pulse rounded-[22px] border border-white/[0.06] bg-gradient-to-b from-[#16120f] to-[#0c0a09]" />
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
