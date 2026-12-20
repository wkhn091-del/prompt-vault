"use client";

import { Film, Loader2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  kitPosterSrc,
  localLivePreviewHtml,
  localLivePreviewSrc,
} from "@/lib/live-registry";
import { isVideoMedia } from "@/lib/media-kind";
import type { MediaType } from "@/lib/types";
import {
  releaseVideo,
  requestVideoPlay,
  unloadVideo,
} from "@/lib/video-play-budget";
import { LoopHtmlPreview } from "./LoopHtmlPreview";
import { ScaledLivePreview } from "./ScaledLivePreview";

type MediaPreviewProps = {
  mediaUrl?: string | null;
  mediaType?: MediaType | null;
  previewHtml?: string | null;
  backdropColor?: string | null;
  title: string;
  slug?: string | null;
  className?: string;
  /** card = scaled non-interactive; modal = full interactive live site */
  liveMode?: "card" | "modal";
  /** When true and HTML exists, show live HTML even if a video is also present. */
  preferHtml?: boolean;
  /**
   * Card grid: run smart HTML demo-reel Loop (LoopHtmlPreview).
   * OFF by default — many concurrent iframe loops freeze the vault.
   * Pass true later when you want the Motionsites-style auto demo back.
   * Never overrides a real preview video when media is video.
   */
  demoLoop?: boolean;
  /** Above-the-fold cards: eager image/video attach */
  priority?: boolean;
  /** When true, never mount gated live kit iframes (poster only). */
  locked?: boolean;
};

/**
 * Native muted loop video — GPU-composited (much smoother than canvas blit).
 * Overlay blocks controls / context menu. Only plays when on-screen.
 */
function LoopVideo({
  src,
  posterUrl,
  className = "",
  priority = false,
}: {
  src: string;
  /** Still frame so cards never look empty when the play budget pauses video. */
  posterUrl?: string | null;
  className?: string;
  /** Modal / hero: start loading immediately */
  priority?: boolean;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [visible, setVisible] = useState(priority);
  const [posterFailed, setPosterFailed] = useState(!posterUrl);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap || priority) {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        setVisible(entry.isIntersecting && entry.intersectionRatio > 0.35);
      },
      { rootMargin: "60px 0px", threshold: [0, 0.35, 0.6] },
    );
    io.observe(wrap);
    return () => io.disconnect();
  }, [priority, src]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.loop = true;
    video.disablePictureInPicture = true;
    video.disableRemotePlayback = true;

    if (!visible) {
      setPlaying(false);
      unloadVideo(video);
      return () => unloadVideo(video);
    }

    if (video.getAttribute("src") !== src) {
      video.setAttribute("src", src);
      video.load();
    }

    const markPlaying = () => {
      if (!video.paused && !video.ended) setPlaying(true);
    };
    const markPaused = () => setPlaying(false);

    const play = () => requestVideoPlay(video, priority ? 3 : 2);

    const onMeta = () => {
      if (Number.isFinite(video.duration) && video.duration > 0.4) {
        try {
          if (video.currentTime < 0.05) video.currentTime = 0.08;
        } catch {
          /* ignore */
        }
      }
      play();
    };

    video.addEventListener("loadeddata", onMeta);
    video.addEventListener("canplay", play);
    video.addEventListener("playing", markPlaying);
    video.addEventListener("pause", markPaused);
    video.addEventListener("emptied", markPaused);
    play();

    return () => {
      video.removeEventListener("loadeddata", onMeta);
      video.removeEventListener("canplay", play);
      video.removeEventListener("playing", markPlaying);
      video.removeEventListener("pause", markPaused);
      video.removeEventListener("emptied", markPaused);
      setPlaying(false);
      releaseVideo(video);
    };
  }, [visible, src, priority]);

  const showPoster = Boolean(posterUrl) && !posterFailed && !playing;

  return (
    <div
      ref={wrapRef}
      className={`preview-video-wrap relative h-full w-full overflow-hidden bg-[#0d0d10] select-none ${className}`}
      onContextMenu={(e) => e.preventDefault()}
    >
      {!playing && !showPoster && (
        <div className="absolute inset-0 z-0 flex items-center justify-center">
          <div className="card-media-shimmer absolute inset-0" />
          <Loader2 className="relative z-[1] size-5 animate-spin text-white/35" />
        </div>
      )}
      {showPoster && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={posterUrl!}
          alt=""
          className="pointer-events-none absolute inset-0 z-0 h-full w-full object-cover"
          loading={priority ? "eager" : "lazy"}
          decoding={priority ? "sync" : "async"}
          draggable={false}
          onError={() => setPosterFailed(true)}
        />
      )}
      {visible && (
        <video
          ref={videoRef}
          muted
          loop
          playsInline
          preload="none"
          poster={posterUrl && !posterFailed ? posterUrl : undefined}
          disablePictureInPicture
          controls={false}
          className="pointer-events-none absolute inset-0 z-[1] h-full w-full object-cover"
          aria-hidden
        />
      )}
      <div className="absolute inset-0 z-[2]" aria-hidden />
    </div>
  );
}

function StillImage({
  src,
  alt,
  backdropColor,
  className = "",
  priority = false,
  fallbackSrc,
}: {
  src: string;
  alt: string;
  backdropColor?: string | null;
  className?: string;
  priority?: boolean;
  /** Second chance (kit poster) so cards never stay pitch black. */
  fallbackSrc?: string | null;
}) {
  const [activeSrc, setActiveSrc] = useState(src);
  const [loaded, setLoaded] = useState(false);
  const triedFallback = useRef(false);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    setActiveSrc(src);
    setLoaded(false);
    triedFallback.current = false;
  }, [src]);

  // Cached images often fire onLoad before React hydrates the handler —
  // without this check they stay opacity-0 forever (empty grey/black cards).
  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setLoaded(true);
    }
  }, [activeSrc]);

  return (
    <div
      className={`relative h-full w-full overflow-hidden ${className}`}
      style={{ background: backdropColor || "#141416" }}
    >
      {!loaded && (
        <div className="absolute inset-0 z-[1] flex items-center justify-center">
          <div className="card-media-shimmer absolute inset-0" />
          <Loader2 className="relative z-[1] size-5 animate-spin text-white/35" />
        </div>
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={imgRef}
        src={activeSrc}
        alt={alt}
        className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${
          loaded ? "opacity-100" : "opacity-0"
        }`}
        loading={priority ? "eager" : "lazy"}
        decoding={priority ? "sync" : "async"}
        fetchPriority={priority ? "high" : "auto"}
        draggable={false}
        onLoad={() => setLoaded(true)}
        onError={() => {
          if (
            !triedFallback.current &&
            fallbackSrc &&
            fallbackSrc !== activeSrc
          ) {
            triedFallback.current = true;
            setLoaded(false);
            setActiveSrc(fallbackSrc);
            return;
          }
          setLoaded(true);
        }}
      />
    </div>
  );
}

function StaticLiveCardFace({
  title,
  backdropColor,
  posterUrl,
  className = "",
  priority = false,
  locked = false,
}: {
  title: string;
  backdropColor?: string | null;
  posterUrl?: string | null;
  className?: string;
  priority?: boolean;
  locked?: boolean;
}) {
  const [posterFailed, setPosterFailed] = useState(!posterUrl);

  if (!posterFailed && posterUrl) {
    return (
      <StillImage
        src={posterUrl}
        alt={title}
        backdropColor={backdropColor}
        className={className}
        priority={priority}
      />
    );
  }

  return (
    <div
      className={`relative h-full w-full overflow-hidden ${className}`}
      style={{ background: backdropColor || "#141416" }}
    >
      {locked ? (
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(145deg, ${backdropColor || "#1a1a1e"} 0%, #0a0a0c 100%)`,
          }}
          aria-hidden
        />
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-4 text-center">
          <div className="size-7 rounded-full bg-white/12" />
          <p className="text-[12px] font-medium text-white/45">
            Live site · tap to open
          </p>
        </div>
      )}
    </div>
  );
}

export function MediaPreview({
  mediaUrl,
  mediaType,
  previewHtml,
  backdropColor,
  title,
  slug,
  className = "",
  liveMode = "card",
  preferHtml = false,
  /** Kept for re-enable — default false so good videos (Haldoren, KV Freight, …) stay videos */
  demoLoop = false,
  priority = false,
  locked = false,
}: MediaPreviewProps) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const liveSrc = useMemo(
    () => (!locked && slug ? localLivePreviewSrc(slug) : null),
    [slug, locked],
  );

  const resolvedHtml = useMemo(() => {
    if (liveSrc) return null;
    if (previewHtml && previewHtml.length > 40) return previewHtml;
    if (slug) return localLivePreviewHtml(slug);
    return null;
  }, [previewHtml, slug, liveSrc]);

  const isVideo = isVideoMedia(mediaUrl, mediaType);
  const hasHtmlPreview = Boolean(liveSrc) || Boolean(resolvedHtml);
  // List API omits preview_html — still treat live_preview / known kit slugs as live cards.
  // Premium locked cards strip mediaUrl → fall back to kit poster teaser.
  const isLiveKitCard =
    mediaType === "live_preview" ||
    mediaType === "video" ||
    Boolean(liveSrc) ||
    hasHtmlPreview ||
    Boolean(slug);
  // Modal HTML tab may override video — preferHtml wins in modal only.
  const allowLiveHtml =
    isLiveKitCard &&
    (preferHtml || !isVideo) &&
    (preferHtml ||
      mediaType === "live_preview" ||
      demoLoop ||
      hasHtmlPreview);
  // Grid cards: never mount kit iframes (8+ heavy sites freeze Featured).
  // Live HTML only in modal, or when preferHtml/demoLoop is explicit.
  const shouldShowLiveHtml =
    allowLiveHtml && (liveMode === "modal" || preferHtml || demoLoop);
  const kitPosterUrl = slug ? kitPosterSrc(slug) : null;
  // Prefer a real still: media image → kit poster (never an iframe on the grid).
  const cardStillUrl =
    mediaUrl && !isVideo ? mediaUrl : kitPosterUrl;

  // Card grid: still image / kit poster — never a live iframe by default.
  // Locked cards always prefer public kit posters (reliable teaser, no black voids).
  // Videos on the grid prefer poster stills (avoids black boxes while buffering).
  if (liveMode === "card" && !preferHtml && !demoLoop) {
    if (locked && kitPosterUrl) {
      return (
        <StillImage
          src={kitPosterUrl}
          alt={title}
          // Never use site chrome white as empty-state fill (reads as blank card).
          backdropColor="#141416"
          className={className}
          priority={priority || true}
          fallbackSrc={mediaUrl && !isVideo ? mediaUrl : null}
        />
      );
    }
    if (mediaUrl && !isVideo) {
      return (
        <StillImage
          src={mediaUrl}
          alt={title}
          backdropColor={backdropColor}
          className={className}
          priority={priority}
          fallbackSrc={kitPosterUrl}
        />
      );
    }
    if (kitPosterUrl && (isVideo || isLiveKitCard)) {
      return (
        <StillImage
          src={kitPosterUrl}
          alt={title}
          backdropColor={backdropColor}
          className={className}
          priority={priority}
        />
      );
    }
    if (locked || (isLiveKitCard && !isVideo)) {
      return (
        <StaticLiveCardFace
          title={title}
          backdropColor={backdropColor}
          posterUrl={cardStillUrl || kitPosterUrl}
          className={className}
          priority={priority}
          locked={locked}
        />
      );
    }
  }

  // Motionsites-style auto demo reel (director cursor) — opt-in via demoLoop.
  // Modal "HTML" tab passes demoLoop so the side preview loops like Motionsites.
  if (shouldShowLiveHtml && demoLoop && (liveSrc || resolvedHtml)) {
    return (
      <LoopHtmlPreview
        src={liveSrc}
        html={resolvedHtml}
        title={title}
        slug={slug}
        mode={liveMode}
        eager={liveMode === "modal" || priority}
        className={className}
      />
    );
  }

  if (shouldShowLiveHtml && liveSrc) {
    return (
      <ScaledLivePreview
        src={liveSrc}
        title={title}
        mode={liveMode}
        className={className}
      />
    );
  }

  if (shouldShowLiveHtml && resolvedHtml) {
    return (
      <ScaledLivePreview
        html={resolvedHtml}
        title={title}
        mode={liveMode}
        className={className}
      />
    );
  }

  if (!mediaUrl) {
    return (
      <div
        className={`flex h-full w-full flex-col items-center justify-center gap-2 bg-[#0d0d10] text-[#5a5a62] ${className}`}
      >
        <Film className="size-6" />
        <span className="text-xs tracking-wide">No preview</span>
      </div>
    );
  }

  if (isVideo && mediaUrl) {
    if (!mounted) {
      if (kitPosterUrl) {
        return (
          <div
            className={`relative h-full w-full overflow-hidden bg-[#0d0d10] ${className}`}
            aria-hidden
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={kitPosterUrl}
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
              loading={priority ? "eager" : "lazy"}
              decoding={priority ? "sync" : "async"}
              draggable={false}
            />
          </div>
        );
      }
      return (
        <div className={`h-full w-full bg-[#0d0d10] ${className}`} aria-hidden />
      );
    }
    return (
      <LoopVideo
        src={mediaUrl}
        posterUrl={kitPosterUrl}
        className={className}
        priority={liveMode === "modal" || priority}
      />
    );
  }

  return (
    <div
      className={`relative h-full w-full overflow-hidden ${className}`}
      style={{ background: backdropColor || "#141416" }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={mediaUrl}
        alt={title}
        className="absolute inset-0 h-full w-full object-cover"
        loading={priority ? "eager" : "lazy"}
        decoding={priority ? "sync" : "async"}
        fetchPriority={priority ? "high" : "auto"}
        draggable={false}
      />
    </div>
  );
}
