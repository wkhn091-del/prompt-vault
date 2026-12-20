"use client";

import { authFetch } from "@/lib/auth-fetch";

/**
 * Own clipboard helper — deliberately NOT imported from sites-bodies.ts,
 * which would pull every format body into the client bundle.
 */
async function copyTextToClipboard(text: string): Promise<boolean> {
  const value = text.trim();
  if (!value) return false;
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      /* fall through */
    }
  }
  if (typeof document === "undefined") return false;
  const ta = document.createElement("textarea");
  ta.value = value;
  ta.setAttribute("readonly", "");
  ta.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;";
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  document.body.removeChild(ta);
  return ok;
}

export type CopyResult =
  | { ok: true }
  | { ok: false; reason: "locked" | "signin" | "empty" | "clipboard" | "error" };

async function fetchBody(id: string): Promise<{ body?: string; status: number }> {
  const res = await authFetch(`/api/os/asset/${encodeURIComponent(id)}?body=1`);
  if (!res.ok) return { status: res.status };
  const data = (await res.json()) as { body?: string };
  return { body: data.body, status: res.status };
}

/**
 * Copy a protected asset body straight to the clipboard without rendering it.
 * Uses ClipboardItem with a pending promise so Safari keeps the user gesture.
 */
export async function copyProtectedAsset(id: string): Promise<CopyResult> {
  let status = 0;
  const pending = fetchBody(id).then((r) => {
    status = r.status;
    return r.body ?? "";
  });

  if (
    typeof window !== "undefined" &&
    "ClipboardItem" in window &&
    navigator.clipboard?.write
  ) {
    try {
      const item = new ClipboardItem({
        "text/plain": pending.then((text) => {
          if (!text) throw new Error("empty");
          return new Blob([text], { type: "text/plain" });
        }),
      });
      await navigator.clipboard.write([item]);
      return { ok: true };
    } catch {
      /* fall back below */
    }
  }

  const text = await pending.catch(() => "");
  if (!text) {
    if (status === 403) return { ok: false, reason: "locked" };
    if (status === 401) return { ok: false, reason: "signin" };
    if (status === 404) return { ok: false, reason: "empty" };
    return { ok: false, reason: "error" };
  }
  const ok = await copyTextToClipboard(text);
  return ok ? { ok: true } : { ok: false, reason: "clipboard" };
}

/** Copy already-generated text (blueprints, scripts) — not secret, user-built. */
export async function copyPlainText(text: string): Promise<boolean> {
  return copyTextToClipboard(text);
}
