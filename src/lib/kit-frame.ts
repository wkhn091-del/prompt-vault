"use client";

import { useEffect, useState } from "react";

/**
 * Our own kit files under /kits (gated by /api/kit). They need a real origin:
 * module scripts, fonts and GLBs are fetched with cookies + CORS, and an opaque
 * sandbox origin turns every one of those into a /login redirect.
 * Never use this for user/DB-provided HTML — that stays "allow-scripts" only.
 */
export const KIT_SANDBOX = "allow-scripts allow-same-origin allow-forms allow-popups";
export const INLINE_SANDBOX = "allow-scripts";

export function isTrustedKitSrc(src: string | null | undefined): src is string {
  return Boolean(src && (src.startsWith("/kits/") || src.startsWith("/api/kit/")));
}

export function kitSlugFromSrc(src: string | null | undefined): string | null {
  if (!src) return null;
  const m = src.match(/\/api\/kit\/([^/]+)\//) || src.match(/\/kits\/([^/]+)\//);
  return m?.[1] ?? null;
}

/** "missing" only when the server says the file is not there (404). */
export function useKitFileStatus(src: string | null | undefined): "checking" | "ok" | "missing" {
  const [state, setState] = useState<{ src: string | null; status: "checking" | "ok" | "missing" }>({
    src: null,
    status: "checking",
  });

  useEffect(() => {
    if (!isTrustedKitSrc(src)) return;
    let cancelled = false;
    fetch(src, { method: "HEAD", credentials: "include", cache: "no-store" })
      .then((res) => {
        if (!cancelled) setState({ src, status: res.status === 404 ? "missing" : "ok" });
      })
      .catch(() => {
        if (!cancelled) setState({ src, status: "ok" });
      });
    return () => {
      cancelled = true;
    };
  }, [src]);

  if (!isTrustedKitSrc(src)) return "ok";
  return state.src === src ? state.status : "checking";
}
