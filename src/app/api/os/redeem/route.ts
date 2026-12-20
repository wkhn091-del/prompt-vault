import { NextResponse } from "next/server";
import { z } from "zod";
import { NO_STORE } from "@/lib/omek/auth";
import { hashCode } from "@/lib/omek/codes";
import { getViewer } from "@/lib/omek/tiers";
import { createServiceClient, hasSupabaseEnv } from "@/lib/supabase";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MESSAGES: Record<string, string> = {
  ok: "הקוד מומש, המסלול נפתח",
  already: "הקוד הזה כבר מומש בחשבון שלך",
  invalid: "הקוד לא נמצא או לא פעיל",
  expired: "תוקף הקוד הסתיים",
  used_up: "הקוד כבר נוצל עד הסוף",
};

/** Redeem an access code → upgrades user_tiers (atomic SQL function, service role). */
export async function POST(req: Request) {
  const limited = rateLimit(`os-redeem:${clientIp(req)}`, 8, 10 * 60_000);
  if (!limited.ok) return NextResponse.json({ error: "יותר מדי ניסיונות, נסו שוב מאוחר יותר" }, { status: 429, headers: NO_STORE });

  const viewer = await getViewer(req);
  if (!viewer.user) return NextResponse.json({ error: "צריך להתחבר" }, { status: 401, headers: NO_STORE });

  const parsed = z.object({ code: z.string().trim().min(6).max(40) }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "קוד לא תקין" }, { status: 400, headers: NO_STORE });

  if (!hasSupabaseEnv() || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json({ error: "השרת לא מוגדר" }, { status: 503, headers: NO_STORE });
  }
  const db = createServiceClient();
  const { data, error } = await db.rpc("omek_redeem_access_code", {
    p_code_hash: hashCode(parsed.data.code),
    p_user_id: viewer.user.id,
    p_email: viewer.user.email ?? null,
  });
  if (error) return NextResponse.json({ error: "המימוש נכשל" }, { status: 500, headers: NO_STORE });
  const row = (Array.isArray(data) ? data[0] : data) as { ok: boolean; tier: string | null; message: string } | null;
  if (!row) return NextResponse.json({ error: "המימוש נכשל" }, { status: 500, headers: NO_STORE });
  return NextResponse.json(
    { ok: row.ok, tier: row.tier, message: MESSAGES[row.message] ?? row.message },
    { status: row.ok ? 200 : 400, headers: NO_STORE },
  );
}
