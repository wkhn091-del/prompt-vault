"use client";

import { useEffect } from "react";

/**
 * Register SW for installability only.
 * Never force-reload on update — that kicked students back to /login mid-class.
 */
export function PwaRegister() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator)) return;
    if (!window.isSecureContext) return;

    const register = () => {
      navigator.serviceWorker
        .register("/sw.js")
        .then((reg) => {
          // Quiet background update — apply on next natural visit, no reload.
          void reg.update().catch(() => undefined);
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
