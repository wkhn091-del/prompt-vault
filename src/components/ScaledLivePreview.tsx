"use client";

import { useEffect, useRef, useState } from "react";
import { kitPosterSrc } from "@/lib/live-registry";
import {
  INLINE_SANDBOX,
  KIT_SANDBOX,
  isTrustedKitSrc,
  kitSlugFromSrc,
  useKitFileStatus,
} from "@/lib/kit-frame";
import { KitFrameOverlay } from "./KitFrameOverlay";

type ScaledLivePreviewProps = {
  /** Inline HTML (srcDoc). Prefer `src` for large kit files. */
  html?: string;
  /** URL to HTML file — loads on demand, better for big kits. */
  src?: string;
  title: string;
  /** Card: non-interactive, fills the box. Modal: interactive, whole 1440×900 page visible. */
  mode?: "card" | "modal";
  className?: string;
};

const DESIGN_W = 1440;
const DESIGN_H = 900;

export function ScaledLivePreview({
  html,
  src,
  title,
  mode = "card",
  className = "",
}: ScaledLivePreviewProps) {
  const shellRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ scale: 0, x: 0, y: 0 });
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const trusted = isTrustedKitSrc(src);
  const fileStatus = useKitFileStatus(trusted ? src : null);
  const slug = trusted ? kitSlugFromSrc(src) : null;
  const frameKey = src || `doc:${html?.length ?? 0}`;

  useEffect(() => {
    const el = shellRef.current;
    if (!el) return;

    const update = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w <= 0 || h <= 0) return;
      // Card: cover (no empty corner). Modal: contain (the whole page is reachable).
      const scale = mode === "card" ? Math.max(w / DESIGN_W, h / DESIGN_H) : Math.min(w / DESIGN_W, h / DESIGN_H);
      setFit({ scale, x: (w - DESIGN_W * scale) / 2, y: mode === "card" ? 0 : (h - DESIGN_H * scale) / 2 });
    };

    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [html, src, mode]);

  const interactive = mode === "modal";
  if (!html && !src) return null;

  const missing = trusted && fileStatus === "missing";
  const overlay = missing ? "missing" : loadedKey === frameKey ? "ready" : "loading";

  return (
    <div
      ref={shellRef}
      dir="ltr"
      className={`relative h-full w-full overflow-hidden bg-[#0d0d10] ${className}`}
    >
      {fit.scale > 0 && !missing && (
        <iframe
          key={frameKey}
          title={title}
          {...(src ? { src } : { srcDoc: html })}
          // Our own /kits files get a real origin; inline HTML never does (stored XSS).
          sandbox={trusted ? KIT_SANDBOX : INLINE_SANDBOX}
          referrerPolicy="no-referrer"
          loading={interactive ? "eager" : "lazy"}
          onLoad={() => setLoadedKey(frameKey)}
          style={{
            position: "absolute",
            top: fit.y,
            left: fit.x,
            width: DESIGN_W,
            height: DESIGN_H,
            border: 0,
            pointerEvents: interactive ? "auto" : "none",
            transform: `scale(${fit.scale})`,
            transformOrigin: "top left",
          }}
        />
      )}
      <KitFrameOverlay state={overlay} posterUrl={slug ? kitPosterSrc(slug) : null} />
    </div>
  );
}
