import "server-only";
import { NextResponse } from "next/server";
import { NO_STORE } from "@/lib/omek/auth";
import { getViewer } from "@/lib/omek/tiers";
import { clientIp, rateLimitAsync } from "@/lib/rate-limit";
import { hubStoreReady } from "./store";

export function hubError(status: number, code: string, message: string) {
  return NextResponse.json({ error: code, message }, { status, headers: NO_STORE });
}

export function hubJson(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: NO_STORE });
}

type Viewer = Awaited<ReturnType<typeof getViewer>>;

/** Signed-in user + per-user and per-IP burst limits. Returns a Response when the request must stop. */
export async function hubGate(req: Request, bucket: string, perMinute: number): Promise<{ userId: string; viewer: Viewer } | Response> {
  if (!hubStoreReady()) return hubError(503, "not_configured", "Omek AI עדיין לא מוגדר בשרת הזה.");
  const viewer = await getViewer(req);
  if (!viewer.signedIn || !viewer.user) return hubError(401, "signin", "כדי להשתמש ב-Omek AI צריך להתחבר.");
  const userId = viewer.user.id;
  const a = await rateLimitAsync(`hub-${bucket}:${userId}`, perMinute, 60_000);
  const b = await rateLimitAsync(`hub-${bucket}-ip:${clientIp(req)}`, perMinute * 2, 60_000);
  if (!a.ok || !b.ok) return hubError(429, "slow_down", "רגע, יותר מדי בקשות בדקה. נסו שוב בעוד רגע.");
  return { userId, viewer };
}

export function requestOrigin(req: Request): string {
  const env = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (env && process.env.NODE_ENV === "production" && !/localhost|127\.0\.0\.1/.test(new URL(req.url).host)) return env.replace(/\/$/, "");
  return new URL(req.url).origin;
}

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return null;
  }
}
