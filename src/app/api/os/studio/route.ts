import { NextResponse } from "next/server";
import { z } from "zod";
import { NO_STORE } from "@/lib/omek/auth";
import { buildClosingKit } from "@/lib/omek/studio";
import { canUseStudio, getViewer } from "@/lib/omek/tiers";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const t = z.string().trim().max(300).optional();
const schema = z
  .object({
    business: z
      .object({
        name: t,
        field: t,
        city: t,
        phone: z.string().trim().max(40).optional(),
        services: z.array(z.string().trim().max(80)).max(12).optional(),
        usp: t,
      })
      .strict(),
  })
  .strict();

/** Module 3 — closing & marketing kit (call script, objection cards, before/after reels). */
export async function POST(req: Request) {
  const limited = rateLimit(`os-studio:${clientIp(req)}`, 30, 60_000);
  if (!limited.ok) return NextResponse.json({ error: "Rate limit" }, { status: 429, headers: NO_STORE });
  const viewer = await getViewer(req);
  if (!viewer.signedIn) return NextResponse.json({ error: "צריך להתחבר" }, { status: 401, headers: NO_STORE });
  if (!canUseStudio(viewer.tier)) {
    return NextResponse.json({ error: "upgrade", required: "pro" }, { status: 403, headers: NO_STORE });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "חסרים פרטים" }, { status: 400, headers: NO_STORE });
  return NextResponse.json(buildClosingKit(parsed.data.business), { headers: NO_STORE });
}
