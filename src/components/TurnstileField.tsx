"use client";

import { useEffect, useRef, useState } from "react";
import { publicTurnstileSiteKey } from "@/lib/env-public";

declare global {
  interface Window {
    turnstile?: {
      render: (
        el: HTMLElement,
        opts: {
          sitekey: string;
          callback: (token: string) => void;
          "expired-callback"?: () => void;
          "error-callback"?: () => void;
          theme?: "dark" | "light" | "auto";
          appearance?: "always" | "execute" | "interaction-only";
          size?: "normal" | "flexible" | "compact";
        },
      ) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId?: string) => void;
      ready?: (cb: () => void) => void;
    };
  }
}

type Props = {
  onToken: (token: string | null) => void;
};

const SCRIPT_SRC =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

function loadTurnstileScript(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.turnstile) return Promise.resolve();

  const existing = document.querySelector<HTMLScriptElement>(
    `script[src^="https://challenges.cloudflare.com/turnstile"]`,
  );
  if (existing) {
    return new Promise((resolve, reject) => {
      if (window.turnstile) {
        resolve();
        return;
      }
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener(
        "error",
        () => reject(new Error("Turnstile script failed")),
        { once: true },
      );
      window.setTimeout(() => {
        if (window.turnstile) resolve();
      }, 0);
    });
  }

  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SCRIPT_SRC;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Turnstile script failed"));
    document.head.appendChild(s);
  });
}

/** Cloudflare Turnstile — framed to match the dark gold login panel. */
export function TurnstileField({ onToken }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  const onTokenRef = useRef(onToken);
  onTokenRef.current = onToken;
  const siteKey = publicTurnstileSiteKey();
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    siteKey ? "loading" : "ready",
  );

  useEffect(() => {
    if (!siteKey || !hostRef.current) return;
    let cancelled = false;

    async function mount() {
      try {
        await loadTurnstileScript();
        if (cancelled || !hostRef.current || !window.turnstile) return;

        if (widgetId.current) {
          try {
            window.turnstile.remove(widgetId.current);
          } catch {
            /* ignore */
          }
          widgetId.current = null;
        }

        hostRef.current.innerHTML = "";
        widgetId.current = window.turnstile.render(hostRef.current, {
          sitekey: siteKey,
          theme: "dark",
          appearance: "always",
          size: "flexible",
          callback: (token) => {
            onTokenRef.current(token);
            setStatus("ready");
          },
          "expired-callback": () => {
            onTokenRef.current(null);
          },
          "error-callback": () => {
            onTokenRef.current(null);
            setStatus("error");
          },
        });
        setStatus("ready");
      } catch {
        if (!cancelled) {
          onTokenRef.current(null);
          setStatus("error");
        }
      }
    }

    void mount();

    return () => {
      cancelled = true;
      if (widgetId.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetId.current);
        } catch {
          /* ignore */
        }
        widgetId.current = null;
      }
    };
  }, [siteKey]);

  if (!siteKey) return null;

  return (
    <div className="space-y-2.5">
      <p className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.16em] text-white/40">
        Security check
      </p>
      <div className="overflow-hidden rounded-2xl border border-[#d4af7a]/18 bg-black/35 p-3 shadow-[inset_0_1px_0_rgba(240,217,168,0.06)]">
        <div
          ref={hostRef}
          className="flex min-h-[65px] w-full items-center justify-center [&_iframe]:!max-w-full"
        />
      </div>
      {status === "loading" && (
        <p className="text-center text-[11px] text-white/40">
          Loading security check…
        </p>
      )}
      {status === "error" && (
        <p className="text-center text-[11px] text-amber-200/90">
          Security check failed to load. Refresh the page, or allow
          challenges.cloudflare.com.
        </p>
      )}
    </div>
  );
}

export function turnstileConfigured(): boolean {
  return Boolean(publicTurnstileSiteKey());
}

export function resetTurnstile(): void {
  try {
    window.turnstile?.reset();
  } catch {
    /* ignore */
  }
}
