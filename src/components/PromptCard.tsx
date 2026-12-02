"use client";

import { Check, Copy, Film, Loader2, Lock } from "lucide-react";
import { useState } from "react";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { copyAnimationVideo } from "@/lib/copy-screenshot";
import { LIVE_SITE_COIN_PRICE } from "@/lib/kit-shop-constants";
import { isKitUnlocked, liveSiteKitId } from "@/lib/kit-shop";
import type { PromptDTO } from "@/lib/types";
import { GoldCoin } from "./GoldCoin";
import { MediaPreview } from "./MediaPreview";

type PromptCardProps = {
  prompt: PromptDTO;
  /** 1-based display number so you can say “#7” in chat */
  number: number;
  onOpen: (prompt: PromptDTO) => void;
  onUnlock?: (prompt: PromptDTO) => void;
  onCopied: () => void;
  onVideoCopied?: (ok: boolean, error?: string) => void;
  /** First-row / above-fold: eager media */
  priority?: boolean;
  /** Bumps when shop unlocks change */
  shopTick?: number;
};

export function PromptCard({
  prompt,
  number,
  onOpen,
  onUnlock,
  onCopied,
  onVideoCopied,
  priority = false,
  shopTick = 0,
}: PromptCardProps) {
  const { isAdmin } = useIsAdmin();
  const [copied, setCopied] = useState(false);
  const [videoBusy, setVideoBusy] = useState(false);
  const [videoOk, setVideoOk] = useState(false);

  void shopTick;
  const kitId = liveSiteKitId(prompt.slug);
  const unlocked = isKitUnlocked(kitId, isAdmin);
  const locked = Boolean(prompt.isPremium) && !unlocked;
  const price = LIVE_SITE_COIN_PRICE;

  const hasVideo =
    !locked &&
    Boolean(
      prompt.mediaUrl &&
        (prompt.mediaType === "video" ||
          /\/media(\?|$)/i.test(prompt.mediaUrl) ||
          /\.(mp4|webm|mov)(\?|#|$)/i.test(prompt.mediaUrl)),
    );

  async function copyPrompt(e: React.MouseEvent) {
    e.stopPropagation();
    if (locked) {
      onUnlock?.(prompt);
      return;
    }
    try {
      let text = prompt.promptText;
      if (!text) {
        const { authFetch } = await import("@/lib/auth-fetch");
        const res = await authFetch(`/api/prompts/${prompt.id}`);
        const data = await res.json();
        text = (data.prompt?.promptText as string | undefined) || "";
        if (!text) return;
      }
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onCopied();
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* toast handled by parent if needed */
    }
  }

  async function copyVideo(e: React.MouseEvent) {
    e.stopPropagation();
    if (locked) {
      onUnlock?.(prompt);
      return;
    }
    if (videoBusy) return;
    setVideoBusy(true);
    const result = await copyAnimationVideo({
      mediaUrl: prompt.mediaUrl,
      mediaType: prompt.mediaType,
    });
    setVideoBusy(false);
    if (result.ok) {
      setVideoOk(true);
      onVideoCopied?.(true);
      setTimeout(() => setVideoOk(false), 1600);
    } else {
      onVideoCopied?.(false, result.error);
    }
  }

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={() => onOpen(prompt)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen(prompt);
        }
      }}
      className="group cursor-pointer overflow-hidden rounded-[22px] border border-white/[0.06] bg-[#0c0c0e] shadow-[0_0_0_1px_rgba(255,255,255,0.02)] transition-[transform,box-shadow,border-color] duration-300 ease-[cubic-bezier(0.22,0.8,0.24,1)] hover:-translate-y-1 hover:border-white/[0.12] hover:shadow-[0_24px_60px_-28px_rgba(0,0,0,0.85)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/30"
    >
      <div className="relative aspect-[16/10] overflow-hidden bg-black">
        <span className="absolute left-3 top-3 z-10 inline-flex min-w-9 items-center justify-center rounded-[10px] border border-white/20 bg-black/75 px-2.5 py-1 font-mono text-[13px] font-bold tracking-tight text-white backdrop-blur-md">
          #{number}
        </span>
        {locked && (
          <span className="absolute right-3 top-3 z-10 inline-flex items-center gap-1 rounded-full border border-[#c4a574]/45 bg-[linear-gradient(160deg,#1a1410_0%,#0a0806_100%)] px-2 py-0.5 font-mono text-[11px] font-extrabold text-[#ffe0a8] shadow-[inset_0_1px_0_rgba(255,224,168,0.12)] backdrop-blur-md">
            {price}
            <GoldCoin size={14} />
          </span>
        )}
        <MediaPreview
          mediaUrl={locked ? null : prompt.mediaUrl}
          mediaType={prompt.mediaType}
          previewHtml={null}
          backdropColor={prompt.backdropColor}
          title={prompt.title}
          slug={prompt.slug}
          priority={priority}
          locked={locked}
          className={`transition-transform duration-700 ease-[cubic-bezier(0.22,0.8,0.24,1)] group-hover:scale-[1.03] ${
            locked ? "brightness-[0.72]" : ""
          }`}
        />
        {locked && (
          <div className="pointer-events-none absolute inset-0 z-[5] flex flex-col items-center justify-center gap-1.5 bg-gradient-to-t from-black/55 via-black/20 to-black/10">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#c4a574]/45 bg-black/70 px-3 py-1.5 text-[12px] font-extrabold text-[#ffe0a8] backdrop-blur-[2px]">
              <Lock className="size-3.5" />
              {price}
              <GoldCoin size={16} />
            </span>
            <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-white/55">
              Locked
            </span>
          </div>
        )}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/50 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
      </div>

      <div className="flex items-center justify-between gap-3 px-4 py-3.5">
        <div className="min-w-0">
          <h3 className="truncate text-[15px] font-semibold tracking-[-0.02em] text-white">
            <span className="mr-1.5 font-mono text-white/40">#{number}</span>
            {prompt.title}
          </h3>
          <p className="mt-0.5 truncate text-[12px] font-medium tracking-wide text-white/40">
            {locked
              ? "Locked · earn coins in Studies"
              : isAdmin
                ? "Admin · unlocked"
                : prompt.category}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {locked ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onUnlock?.(prompt);
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[12px] font-bold tracking-tight text-black transition hover:bg-zinc-200"
              aria-label={`Unlock for ${price} coins`}
            >
              <Lock className="size-3.5" />
              <span className="hidden sm:inline">Unlock · {price}</span>
              <GoldCoin size={14} />
            </button>
          ) : (
            <>
              {hasVideo && (
                <button
                  type="button"
                  onClick={(e) => void copyVideo(e)}
                  disabled={videoBusy}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 text-[12px] font-semibold tracking-tight text-white/70 transition hover:border-white/20 hover:bg-white hover:text-black disabled:opacity-50"
                  aria-label="Copy video link"
                  title="Copy the animation video URL"
                >
                  {videoBusy ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : videoOk ? (
                    <Check className="size-3.5 text-emerald-400" />
                  ) : (
                    <Film className="size-3.5" />
                  )}
                  <span className="hidden sm:inline">
                    {videoOk ? "Copied" : "Video"}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={(e) => void copyPrompt(e)}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 text-[12px] font-semibold tracking-tight text-white/70 transition hover:border-white/20 hover:bg-white hover:text-black"
                aria-label="Copy prompt"
                title="Copy prompt"
              >
                {copied ? (
                  <Check className="size-3.5 text-emerald-400" />
                ) : (
                  <Copy className="size-3.5" />
                )}
                <span className="hidden sm:inline">
                  {copied ? "Copied" : "Copy"}
                </span>
              </button>
            </>
          )}
        </div>
      </div>
    </article>
  );
}
