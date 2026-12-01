"use client";

import { useEffect } from "react";

/** Registers the installability service worker (HTTPS / localhost only). */
export function PwaRegister() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator)) return;
    if (!window.isSecureContext) return;

    const register = () => {
      navigator.serviceWorker
        .register("/sw.js")
        .then((reg) => {
          // Force clients onto the new shell cache (drops stale Copy HTML UI).
          void reg.update();
          if (reg.waiting) void reg.waiting.postMessage({ type: "SKIP_WAITING" });
          navigator.serviceWorker.addEventListener("controllerchange", () => {
            // One reload after SW swap so hashed Next chunks match the new shell.
            if (sessionStorage.getItem("pv_sw_reloaded") === "1") return;
            sessionStorage.setItem("pv_sw_reloaded", "1");
            window.location.reload();
          });
        })
        .catch(() => {
          /* best-effort */
        });
    };

    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });
  }, []);

  return null;
}
