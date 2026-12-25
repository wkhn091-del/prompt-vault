"use client";

import { useEffect, useRef, useState, type SyntheticEvent } from "react";
import { usePageVisible } from "@/hooks/usePageVisible";
import {
  INLINE_SANDBOX,
  KIT_SANDBOX,
  isTrustedKitSrc,
  kitSlugFromSrc,
  useKitFileStatus,
} from "@/lib/kit-frame";
import { requestHtmlSlot } from "@/lib/live-html-budget";
import { kitPosterSrc } from "@/lib/live-registry";
import { buildLoopDirectorScript } from "@/lib/loop-director";
import { KitFrameOverlay } from "./KitFrameOverlay";

type LoopHtmlPreviewProps = {
  html?: string | null;
  src?: string | null;
  title: string;
  slug?: string | null;
  speed?: number;
  mode?: "card" | "modal";
  compact?: boolean;
  eager?: boolean;
  className?: string;
};

const DESIGN_W = 1440;
const DESIGN_H = 900;

function withBaseAndDirector(
  html: string,
  baseHref: string,
  speed: number,
  slug?: string | null,
  compact?: boolean,
): string {
  const boot = `<script>${buildLoopDirectorScript({ speed, slug, compact })}<\/script>`;
  let out = html;
  if (!/<base\s/i.test(out)) {
    out = out.replace(
      /<head([^>]*)>/i,
      `<head$1><base href="${baseHref}">`,
    );
  }
  if (/<\/body>/i.test(out)) out = out.replace(/<\/body>/i, `${boot}</body>`);
  else out = `${out}${boot}`;
  return out;
}

function injectDirector(
  iframe: HTMLIFrameElement,
  speed: number,
  slug?: string | null,
  compact?: boolean,
) {
  try {
    const doc = iframe.contentDocument;
    if (!doc?.documentElement || doc.getElementById("pv-demo-cursor")) return;
    const s = doc.createElement("script");
    s.textContent = buildLoopDirectorScript({ speed, slug, compact });
    doc.documentElement.appendChild(s);
  } catch {
    /* cross-origin / sandbox */
  }
}

/**
 * Loop preview: trusted kit URLs load via iframe src (webpack + relative
 * assets stay intact). Inline HTML falls back to srcDoc + baked director.
 */
export function LoopHtmlPreview({
  html,
  src,
  title,
  slug,
  speed = 1.55,
  mode = "modal",
  compact = false,
  eager = false,
  className = "",
}: LoopHtmlPreviewProps) {
  const shellRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.25);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const startHot = mode === "modal" || eager;
  const [near, setNear] = useState(startHot);
  const [slotLive, setLive] = useState(startHot);
  const live = slotLive || startHot;
  const [srcDoc, setSrcDoc] = useState<string | null>(null);
  const pageVisible = usePageVisible();

  const resolvedSlug = slug || kitSlugFromSrc(src);
  const slotId = `loop-${resolvedSlug || title}-${mode}`;
  const useLiveSrc = isTrustedKitSrc(src);
  const fileStatus = useKitFileStatus(useLiveSrc ? src : null);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function prep() {
      if (useLiveSrc) {
        if (!cancelled) setSrcDoc(null);
        return;
      }
      if (html && html.trim().length > 20) {
        const doc = withBaseAndDirector(
          html,
          typeof window !== "undefined" ? window.location.origin + "/" : "/",
          speed,
          resolvedSlug,
          compact,
        );
        if (!cancelled) setSrcDoc(doc);
      }
    }

    void prep();
    return () => {
      cancelled = true;
    };
  }, [html, speed, resolvedSlug, compact, useLiveSrc]);

  useEffect(() => {
    if (startHot) return;
    const wrap = shellRef.current;
    if (!wrap) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setNear(true);
      },
      { rootMargin: "320px 0px", threshold: 0.01 },
    );
    io.observe(wrap);
    return () => io.disconnect();
  }, [startHot, src]);

  useEffect(() => {
    if (!near || startHot) return;
    return requestHtmlSlot(slotId, () => setLive(true));
  }, [near, slotId, startHot]);

  useEffect(() => {
    const el = shellRef.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w <= 0 || h <= 0) return;
      // Cover — fill the frame with no black side bars (crops overflow if needed).
      const s = Math.max(w / DESIGN_W, h / DESIGN_H);
      setScale(s);
      setOffset({
        x: (w - DESIGN_W * s) / 2,
        y: (h - DESIGN_H * s) / 2,
      });
    };
    update();
    requestAnimationFrame(update);
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [mode, live, srcDoc, useLiveSrc]);

  // Never gate on scale — a 0-size first paint used to leave the modal black forever
  // when LIVE_SRC pointed at /api/kit but only /kits/ was treated as trusted.
  const missing = useLiveSrc && fileStatus === "missing";
  const frameReady =
    !missing && pageVisible && live && (useLiveSrc ? Boolean(src) : Boolean(srcDoc));
  const frameKey = useLiveSrc ? src || "kit" : "srcdoc";
  const posterUrl = resolvedSlug ? kitPosterSrc(resolvedSlug) : null;

  return (
    <div
      ref={shellRef}
      dir="ltr"
      className={`relative h-full w-full overflow-hidden bg-[#0d0d10] ${className}`}
    >
      {!frameReady ? (
        <>
          <KitFrameOverlay state={missing ? "missing" : "loading"} posterUrl={posterUrl} />
          {!pageVisible && !missing && (
            <p className="absolute inset-x-0 top-3 z-[3] text-center text-[11px] font-medium text-white/60">
              Paused · tab in background
            </p>
          )}
        </>
      ) : (
        <iframe
          key={frameKey}
          title={`${title} · demo`}
          {...(useLiveSrc && src
            ? {
                src,
                onLoad: (e: SyntheticEvent<HTMLIFrameElement>) => {
                  setLoadedKey(frameKey);
                  injectDirector(
                    e.currentTarget,
                    speed,
                    resolvedSlug,
                    compact,
                  );
                },
              }
            : { srcDoc: srcDoc!, onLoad: () => setLoadedKey(frameKey) })}
          // Our own /kits files get a real origin; inline HTML never does (stored XSS).
          sandbox={useLiveSrc ? KIT_SANDBOX : INLINE_SANDBOX}
          referrerPolicy="no-referrer"
          loading="eager"
          style={{
            position: "absolute",
            top: offset.y,
            left: offset.x,
            width: DESIGN_W,
            height: DESIGN_H,
            border: 0,
            pointerEvents: "none",
            transform: `scale(${scale})`,
            transformOrigin: "top left",
          }}
        />
      )}
      {frameReady && (
        <KitFrameOverlay state={loadedKey === frameKey ? "ready" : "loading"} posterUrl={posterUrl} />
      )}
      <div className="pointer-events-none absolute inset-0 z-[1]" aria-hidden />
    </div>
  );
}
