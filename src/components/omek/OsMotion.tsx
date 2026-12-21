"use client";

import { useEffect } from "react";

const REVEAL = ".os-card, .os-panel, [data-reveal]";
const STAGGER_MS = 55;
const MAX_STAGGER = 8;

/**
 * The OS motion layer: cards and panels rise into view (staggered), and
 * cards follow the pointer with a soft spotlight. Mounted once per OS page. Does nothing under reduced motion.
 */
export function OsMotion({ scope = "main" }: { scope?: string }) {
  useEffect(() => {
    const root = document.querySelector(scope);
    if (!root) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const html = document.documentElement;
    html.classList.add("os-motion");

    let batch = 0;
    let batchTimer = 0;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const el = e.target as HTMLElement;
          el.style.setProperty("--os-d", `${Math.min(batch, MAX_STAGGER) * STAGGER_MS}ms`);
          batch += 1;
          el.classList.add("os-in");
          io.unobserve(el);
        }
        window.clearTimeout(batchTimer);
        batchTimer = window.setTimeout(() => (batch = 0), 120);
      },
      // threshold 0: a panel taller than the screen still counts once any of it shows.
      { rootMargin: "0px 0px -4% 0px", threshold: 0 },
    );

    const register = (el: Element) => {
      if (!(el instanceof HTMLElement) || el.hasAttribute("data-os-reveal")) return;
      // Nested cards ride with their parent.
      if (el.parentElement?.closest("[data-os-reveal]")) return;
      el.setAttribute("data-os-reveal", "");
      io.observe(el);
    };
    root.querySelectorAll(REVEAL).forEach(register);

    const mo = new MutationObserver((records) => {
      for (const r of records)
        r.addedNodes.forEach((n) => {
          if (!(n instanceof HTMLElement)) return;
          if (n.matches(REVEAL)) register(n);
          n.querySelectorAll?.(REVEAL).forEach(register);
        });
    });
    mo.observe(root, { childList: true, subtree: true });

    // Spotlight: one listener for every card.
    let raf = 0;
    const onMove = (ev: PointerEvent) => {
      if (ev.pointerType !== "mouse") return;
      const card = (ev.target as HTMLElement | null)?.closest?.(".os-card") as HTMLElement | null;
      if (!card) return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = card.getBoundingClientRect();
        card.style.setProperty("--mx", `${ev.clientX - r.left}px`);
        card.style.setProperty("--my", `${ev.clientY - r.top}px`);
      });
    };
    root.addEventListener("pointermove", onMove as EventListener, { passive: true });
    // Printing or saving the page shows everything.
    const revealAll = () => root.querySelectorAll("[data-os-reveal]").forEach((el) => el.classList.add("os-in"));
    window.addEventListener("beforeprint", revealAll);

    return () => {
      io.disconnect();
      mo.disconnect();
      root.removeEventListener("pointermove", onMove as EventListener);
      window.removeEventListener("beforeprint", revealAll);
      cancelAnimationFrame(raf);
      window.clearTimeout(batchTimer);
    };
  }, [scope]);
  return null;
}
