"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronRight,
  Copy,
  Crown,
  Heart,
  Link2,
  Lock,
  Loader2,
} from "lucide-react";
import {
  BG_CATEGORIES,
  BG_SORTS,
  displayVideoUrl,
  featuredBackgrounds,
  filterBackgrounds,
  type BackgroundItem,
  type BgCategory,
  type BgSort,
} from "@/lib/backgrounds-catalog";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import {
  backgroundKitId,
  BG_COIN_PRICE,
  getShopCoins,
  hydrateShopFromMeta,
  isKitUnlocked,
  KIT_SHOP_EVENT,
  syncShopFromServer,
  unlockKit,
} from "@/lib/kit-shop";
import { createBrowserClient, hasSupabaseEnv } from "@/lib/supabase";
import {
  releaseVideo,
  requestVideoPlay,
  unloadVideo,
} from "@/lib/video-play-budget";
import { GoldCoin } from "./GoldCoin";
import { ModeSwitcher } from "./ModeSwitcher";
import { SiteHeader } from "./SiteHeader";
import { UnlockCelebration } from "./UnlockCelebration";

/**
 * Fast gallery video:
 * - attach src only near viewport
 * - play only with global decoder budget (max 3)
 * - grid: play on hover, or when clearly visible and a slot is free
 * - leave view → full unload (frees RAM/GPU)
 */
function BgLoopVideo({
  src,
  mode,
  hovered,
  onBroken,
}: {
  src: string;
  mode: "hero" | "grid";
  hovered?: boolean;
  onBroken?: () => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [near, setNear] = useState(false);
  const [mostlyVisible, setMostlyVisible] = useState(false);
  const brokenRef = useRef(false);
  const reducedMotion = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    reducedMotion.current = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
  }, []);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;

    const io = new IntersectionObserver(
      ([entry]) => {
        setNear(entry.isIntersecting);
        setMostlyVisible(
          entry.isIntersecting && entry.intersectionRatio >= 0.45,
        );
      },
      {
        // Tight margin — don't prefetch a whole page of CloudFront MP4s
        rootMargin: mode === "hero" ? "40px 0px" : "80px 0px",
        threshold: [0, 0.25, 0.45, 0.7],
      },
    );
    io.observe(wrap);
    return () => io.disconnect();
  }, [mode]);

  const shouldAttach = near || Boolean(hovered);
  const shouldPlay =
    !reducedMotion.current &&
    shouldAttach &&
    (Boolean(hovered) || mostlyVisible || (mode === "hero" && near));

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const onError = () => {
      if (brokenRef.current) return;
      brokenRef.current = true;
      onBroken?.();
    };
    video.addEventListener("error", onError);

    if (!shouldAttach) {
      unloadVideo(video);
      return () => {
        video.removeEventListener("error", onError);
        unloadVideo(video);
      };
    }

    if (video.getAttribute("src") !== src) {
      video.setAttribute("src", src);
      video.load();
    }

    if (shouldPlay) {
      const priority = hovered ? 4 : mode === "hero" ? 3 : 2;
      const play = () => requestVideoPlay(video, priority);
      video.addEventListener("canplay", play);
      play();
      return () => {
        video.removeEventListener("canplay", play);
        video.removeEventListener("error", onError);
        releaseVideo(video);
      };
    }

    try {
      video.pause();
    } catch {
      /* ignore */
    }
    releaseVideo(video);

    return () => {
      video.removeEventListener("error", onError);
      unloadVideo(video);
    };
  }, [shouldAttach, shouldPlay, src, mode, hovered, onBroken]);

  return (
    <div ref={wrapRef} className="absolute inset-0 bg-[#111]">
      {shouldAttach && (
        <video
          ref={videoRef}
          muted
          loop
          playsInline
          preload="none"
          controls={false}
          disablePictureInPicture
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          aria-hidden
        />
      )}
      <div className="absolute inset-0 z-[1]" aria-hidden />
    </div>
  );
}

function BgCard({
  item,
  size,
  onCopied,
  onBroken,
  shopTick,
  onUnlockToast,
  onUnlocked,
}: {
  item: BackgroundItem;
  size: "hero" | "grid";
  onCopied: () => void;
  onBroken: (id: string) => void;
  shopTick: number;
  onUnlockToast: (ok: boolean, message: string) => void;
  onUnlocked: (title: string, coinsLeft: number) => void;
}) {
  const { isAdmin, ready: adminReady } = useIsAdmin();
  const [copied, setCopied] = useState(false);
  const [hover, setHover] = useState(false);
  const [busy, setBusy] = useState(false);
  const handleBroken = useCallback(
    () => onBroken(item.id),
    [item.id, onBroken],
  );

  void shopTick;
  const kitId = backgroundKitId(item.id);
  const unlocked = !item.premium || isKitUnlocked(kitId, isAdmin);
  const locked =
    adminReady && !isAdmin && Boolean(item.premium) && !unlocked;

  async function copyUrl(e: React.MouseEvent) {
    e.stopPropagation();
    if (locked) return;
    try {
      await navigator.clipboard.writeText(item.videoUrl);
      setCopied(true);
      onCopied();
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* ignore */
    }
  }

  async function onUnlock(e: React.MouseEvent) {
    e.stopPropagation();
    if (busy || unlocked) return;
    setBusy(true);
    try {
      const result = await unlockKit(kitId);
      if (result.ok) {
        onUnlocked(item.title, result.coinsLeft);
      } else {
        onUnlockToast(false, result.error);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <article
      className={`group relative shrink-0 overflow-hidden rounded-[22px] bg-[#111] [content-visibility:auto] [contain-intrinsic-size:320px_200px] ${
        size === "hero"
          ? "aspect-[16/10] w-[min(78vw,420px)] sm:w-[min(48vw,460px)] lg:w-[440px]"
          : "aspect-[16/10] w-full"
      }`}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <BgLoopVideo
        src={displayVideoUrl(item)}
        mode={size}
        hovered={hover}
        onBroken={handleBroken}
      />

      <span
        className={`absolute left-3 top-3 z-10 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] backdrop-blur-md ${
          item.premium
            ? "border border-amber-300/35 bg-amber-400/15 text-amber-100"
            : "border border-emerald-400/30 bg-emerald-400/15 text-emerald-100"
        }`}
      >
        {item.premium ? (
          <>
            <Crown className="size-3 fill-amber-200/40" />
            {locked ? "Paid" : isAdmin ? "Admin" : "Unlocked"}
          </>
        ) : (
          "Free"
        )}
      </span>

      {locked && (
        <span className="absolute right-3 top-3 z-10 inline-flex items-center gap-1 rounded-full border border-[#c4a574]/45 bg-black/65 px-2 py-0.5 font-mono text-[11px] font-extrabold text-[#ffe0a8] backdrop-blur-md">
          {BG_COIN_PRICE}
          <GoldCoin size={14} />
        </span>
      )}

      {locked && (
        <div className="pointer-events-none absolute inset-0 z-[5] flex flex-col items-center justify-center gap-1.5 bg-gradient-to-t from-black/40 via-transparent to-transparent">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#c4a574]/45 bg-black/55 px-3 py-1.5 text-[12px] font-extrabold text-[#ffe0a8] shadow-[0_8px_24px_rgba(0,0,0,0.35)] backdrop-blur-[2px]">
            <Lock className="size-3.5" />
            {BG_COIN_PRICE}
            <GoldCoin size={16} />
          </span>
          <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-white/70">
            Locked
          </span>
        </div>
      )}

      {locked ? (
        <button
          type="button"
          onClick={onUnlock}
          disabled={busy}
          className="absolute bottom-3 right-3 z-10 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[12px] font-bold text-black shadow-lg transition hover:bg-zinc-200 disabled:opacity-60"
        >
          {busy ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <Lock className="size-3.5" />
          )}
          Unlock · {BG_COIN_PRICE}
          <GoldCoin size={14} />
        </button>
      ) : (
        (hover || copied) && (
          <button
            type="button"
            onClick={copyUrl}
            className="absolute bottom-3 right-3 z-10 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-[12px] font-semibold text-black shadow-lg"
          >
            {copied ? (
              <Check className="size-3.5 text-emerald-600" />
            ) : (
              <Link2 className="size-3.5" />
            )}
            {copied ? "Copied" : "Copy URL"}
          </button>
        )
      )}

      {typeof item.likes === "number" && item.likes > 0 && hover && !locked && (
        <span className="absolute right-3 top-3 z-10 inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-1 text-[11px] font-medium text-white">
          <Heart className="size-3 fill-white/80" />
          {item.likes}
        </span>
      )}
    </article>
  );
}

export function BackgroundsApp() {
  const [sort, setSort] = useState<BgSort>("Recent");
  const [category, setCategory] = useState<BgCategory>("All");
  const [toast, setToast] = useState<{
    message: string;
    variant: "ok" | "err";
  } | null>(null);
  const [celeb, setCeleb] = useState<{
    title: string;
    coinsLeft?: number;
  } | null>(null);
  const [gridVisible, setGridVisible] = useState(12);
  const [brokenIds, setBrokenIds] = useState<Set<string>>(() => new Set());
  const [shopTick, setShopTick] = useState(0);
  const [coins, setCoins] = useState(0);
  const { isAdmin, ready: adminReady } = useIsAdmin();
  const catRailRef = useRef<HTMLDivElement>(null);

  const onBroken = useCallback((id: string) => {
    setBrokenIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  }, []);

  const hero = useMemo(
    () => featuredBackgrounds().filter((b) => !brokenIds.has(b.id)),
    [brokenIds],
  );
  // Duplicate strip for seamless CSS marquee (translate -50%).
  const heroLoop = useMemo(() => [...hero, ...hero], [hero]);
  const grid = useMemo(
    () =>
      filterBackgrounds(sort, category).filter((b) => !brokenIds.has(b.id)),
    [sort, category, brokenIds],
  );
  const gridSlice = grid.slice(0, gridVisible);

  useEffect(() => {
    setGridVisible(12);
  }, [sort, category]);

  useEffect(() => {
    const bump = () => {
      setShopTick((t) => t + 1);
      setCoins(getShopCoins());
    };
    bump();
    window.addEventListener(KIT_SHOP_EVENT, bump);
    window.addEventListener("storage", bump);
    return () => {
      window.removeEventListener(KIT_SHOP_EVENT, bump);
      window.removeEventListener("storage", bump);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!hasSupabaseEnv()) return;
      try {
        const supabase = createBrowserClient();
        const { ensureFreshSession } = await import("@/lib/auth-keepalive");
        await ensureFreshSession(supabase);
        const { data } = await supabase.auth.getUser();
        if (cancelled || !data.user) return;
        hydrateShopFromMeta(
          data.user.user_metadata as Record<string, unknown>,
        );
        await syncShopFromServer();
        if (cancelled) return;
        setCoins(getShopCoins());
        setShopTick((t) => t + 1);
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  function showToast(message: string, variant: "ok" | "err" = "ok") {
    setToast({ message, variant });
    setTimeout(() => setToast(null), 1800);
  }

  function onCopied() {
    showToast("Clean URL copied", "ok");
  }

  function scrollCats() {
    catRailRef.current?.scrollBy({ left: 180, behavior: "smooth" });
  }

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-black text-white">
      <div className="vault-grain" aria-hidden />
      <SiteHeader active="backgrounds" />

      <div className="relative z-10 border-b border-white/[0.06] bg-black/40 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1400px] items-center justify-start gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
          <ModeSwitcher active="backgrounds" />
          {adminReady && !isAdmin && (
            <div className="ms-auto inline-flex items-center gap-1.5 rounded-full border border-[#c4a574]/35 bg-black/50 px-2.5 py-1 font-mono text-[12px] font-bold text-[#ffe0a8]">
              {coins}
              <GoldCoin size={16} />
            </div>
          )}
        </div>
      </div>

      <div className="relative z-10 mx-auto max-w-[1400px] px-4 pb-28 pt-6 sm:px-6 lg:px-8">
        {hero.length > 0 && (
          <div className="-mx-4 mb-6 overflow-hidden sm:-mx-6 lg:-mx-8">
            <div className="bg-film-track gap-4 px-4 sm:gap-5 sm:px-6 lg:px-8">
              {heroLoop.map((item, i) => (
                <BgCard
                  key={`hero-${item.id}-${i}`}
                  item={item}
                  size="hero"
                  onCopied={onCopied}
                  onBroken={onBroken}
                  shopTick={shopTick}
                  onUnlockToast={(ok, message) =>
                    showToast(message, ok ? "ok" : "err")
                  }
                  onUnlocked={(title, coinsLeft) =>
                    setCeleb({ title, coinsLeft })
                  }
                />
              ))}
            </div>
          </div>
        )}

        <div className="mb-5 flex flex-wrap items-center gap-2 border-y border-white/[0.06] py-2.5">
          <div className="flex items-center gap-1.5">
            {BG_SORTS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSort(s)}
                className={`rounded-full px-3 py-1.5 text-[12px] font-medium transition ${
                  sort === s
                    ? "bg-white/[0.12] text-white ring-1 ring-white/25"
                    : "text-white/45 hover:bg-white/[0.06] hover:text-white/80"
                }`}
              >
                {s}
              </button>
            ))}
          </div>

          <div className="mx-1 hidden h-5 w-px bg-white/[0.1] sm:block" />

          <div className="flex min-w-0 flex-1 items-center gap-1">
            <div
              ref={catRailRef}
              className="flex min-w-0 flex-1 gap-1 overflow-x-auto scrollbar-none"
            >
              {BG_CATEGORIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCategory(c)}
                  className={`shrink-0 rounded-full px-2.5 py-1.5 text-[12px] font-medium transition ${
                    category === c
                      ? "bg-white/[0.12] text-white"
                      : "text-white/45 hover:bg-white/[0.06] hover:text-white/80"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={scrollCats}
              className="flex size-8 shrink-0 items-center justify-center rounded-full text-white/40 transition hover:bg-white/[0.06] hover:text-white"
              aria-label="More categories"
            >
              <ChevronRight className="size-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {gridSlice.map((item) => (
            <BgCard
              key={item.id}
              item={item}
              size="grid"
              onCopied={onCopied}
              onBroken={onBroken}
              shopTick={shopTick}
              onUnlockToast={(ok, message) =>
                showToast(message, ok ? "ok" : "err")
              }
              onUnlocked={(title, coinsLeft) =>
                setCeleb({ title, coinsLeft })
              }
            />
          ))}
        </div>

        {gridVisible < grid.length && (
          <div className="mt-7 flex justify-center">
            <button
              type="button"
              onClick={() => setGridVisible((n) => n + 12)}
              className="rounded-full border border-white/[0.12] bg-white/[0.04] px-5 py-2 text-[12px] font-semibold text-white/80 transition hover:bg-white/[0.08] hover:text-white"
            >
              Load more ({grid.length - gridVisible} left)
            </button>
          </div>
        )}

        {adminReady && !isAdmin && (
          <p className="mt-6 text-center text-[12px] text-white/40">
            Frames cost {BG_COIN_PRICE} academy coins each. Earn coins in
            Studies, then Unlock to copy the clean URL.
          </p>
        )}

        {grid.length === 0 && (
          <div className="rounded-2xl border border-dashed border-white/[0.1] px-6 py-20 text-center">
            <p className="text-white/60">No backgrounds in this filter.</p>
            <button
              type="button"
              onClick={() => {
                setCategory("All");
                setSort("Recent");
              }}
              className="mt-4 rounded-full bg-white/[0.08] px-4 py-2 text-[13px] text-white/80"
            >
              Reset
            </button>
          </div>
        )}
      </div>

      {toast && (
        <div
          className={`animate-toast-in fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full px-4 py-2 text-[13px] font-semibold shadow-lg ${
            toast.variant === "ok"
              ? "bg-white text-black"
              : "bg-[#3a1515] text-[#ffb4b4] ring-1 ring-red-400/30"
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            {toast.variant === "ok" ? (
              <Copy className="size-3.5" />
            ) : (
              <Lock className="size-3.5" />
            )}
            {toast.message}
          </span>
        </div>
      )}

      <UnlockCelebration
        visible={Boolean(celeb)}
        title={celeb?.title ?? ""}
        coinsLeft={celeb?.coinsLeft}
        onDone={() => setCeleb(null)}
      />
    </div>
  );
}
