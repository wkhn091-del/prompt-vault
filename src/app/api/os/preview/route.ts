import { NextResponse } from "next/server";
import { z } from "zod";
import { NO_STORE } from "@/lib/omek/auth";
import { getViewer, PREVIEW_COOKIE } from "@/lib/omek/tiers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Admin "view as" switch: free / course / pro / admin.
 * Sets an httpOnly cookie that the server honours only for real admins.
 */
export async function POST(req: Request) {
  const v = await getViewer(req);
  if (v.realTier !== "admin") {
    return NextResponse.json({ error: "Admin only" }, { status: 403, headers: NO_STORE });
  }
  const parsed = z.object({ tier: z.enum(["free", "course", "pro", "admin"]) }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Bad tier" }, { status: 400, headers: NO_STORE });

  const res = NextResponse.json({ ok: true, viewAs: parsed.data.tier }, { headers: NO_STORE });
  const secure = new URL(req.url).protocol === "https:";
  if (parsed.data.tier === "admin") {
    res.cookies.set(PREVIEW_COOKIE, "", { path: "/", maxAge: 0, httpOnly: true, sameSite: "lax", secure });
  } else {
    res.cookies.set(PREVIEW_COOKIE, parsed.data.tier, {
      path: "/",
      maxAge: 60 * 60 * 8,
      httpOnly: true,
      sameSite: "lax",
      secure,
    });
  }
  return res;
}
