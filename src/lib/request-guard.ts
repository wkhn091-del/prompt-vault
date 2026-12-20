import type { NextRequest } from "next/server";
import { ACADEMY_URL } from "@/lib/academy-url";

/** Exact host match (not includes) for mutating routes. */
export function assertSameOriginOrAcademy(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  // Same-site navigations / curl without Origin are allowed when Bearer/cookie auth exists.
  if (!origin) return true;

  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    return false;
  }

  const forwarded =
    req.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
    req.headers.get("host") ||
    "";
  const appHost = forwarded.replace(/:\d+$/, "");
  const originHostBare = originHost.replace(/:\d+$/, "");

  if (appHost && originHostBare === appHost) return true;

  try {
    const academyHost = new URL(ACADEMY_URL).host.replace(/:\d+$/, "");
    if (originHostBare === academyHost) return true;
  } catch {
    /* ignore */
  }

  const extra = process.env.ACADEMY_CORS_ORIGINS?.split(",") ?? [];
  for (const o of extra) {
    try {
      const h = new URL(o.trim()).host.replace(/:\d+$/, "");
      if (h && originHostBare === h) return true;
    } catch {
      /* ignore */
    }
  }
  return false;
}

export function noStoreHeaders(): HeadersInit {
  return {
    "Cache-Control": "private, no-store, max-age=0, must-revalidate",
    Pragma: "no-cache",
  };
}
