import { NextResponse } from "next/server";
import { z } from "zod";
import { NO_STORE } from "@/lib/omek/auth";
import { BRAND_LIMITS, brandKitSchema } from "@/lib/omek/brand/kit";
import { countBrandKits, deleteBrandKit, listBrandKits, saveBrandKit } from "@/lib/omek/brand/store";
import { factoryReady } from "@/lib/omek/factory/store";
import { getViewer } from "@/lib/omek/tiers";
import { createServiceClient } from "@/lib/supabase";
import { rateLimitAsync as rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function err(status: number, code: string, message: string) {
  return NextResponse.json({ error: code, message }, { status, headers: NO_STORE });
}

/** The viewer's brand kits and how many more they can keep. */
export async function GET(req: Request) {
  const viewer = await getViewer(req);
  const limit = BRAND_LIMITS[viewer.tier] ?? 1;
  if (!viewer.signedIn || !viewer.user) return NextResponse.json({ signedIn: false, ready: factoryReady(), kits: [], limit }, { headers: NO_STORE });
  if (!factoryReady()) return NextResponse.json({ signedIn: true, ready: false, kits: [], limit }, { headers: NO_STORE });
  try {
    const kits = await listBrandKits(createServiceClient(), viewer.user.id);
    return NextResponse.json({ signedIn: true, ready: true, kits, limit }, { headers: NO_STORE });
  } catch {
    return NextResponse.json({ signedIn: true, ready: false, kits: [], limit }, { headers: NO_STORE });
  }
}

const saveSchema = z.object({ id: z.string().uuid().optional(), kit: brandKitSchema });

export async function POST(req: Request) {
  const viewer = await getViewer(req);
  if (!viewer.signedIn || !viewer.user) return err(401, "signin", "צריך להתחבר כדי לשמור ערכת מותג");
  if (!factoryReady()) return err(503, "not_ready", "ערכות מותג עוד לא הופעלו באתר.");
  const userId = viewer.user.id;
  const burst = await rateLimit(`os-brand-save:${userId}`, 20, 60_000);
  if (!burst.ok) return err(429, "slow_down", "רגע, יותר מדי שמירות בדקה.");
  const parsed = saveSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return err(400, "invalid", parsed.error.issues[0]?.message || "נתונים לא תקינים");
  const db = createServiceClient();
  if (!parsed.data.id) {
    const limit = BRAND_LIMITS[viewer.tier] ?? 1;
    if ((await countBrandKits(db, userId)) >= limit) return err(402, "limit", `במסלול שלך אפשר לשמור עד ${limit} ערכות מותג.`);
  }
  const saved = await saveBrandKit(db, userId, parsed.data.kit, parsed.data.id);
  if ("error" in saved) return err(saved.error === "not_found" ? 404 : 500, saved.error, "השמירה נכשלה. נסו שוב.");
  return NextResponse.json({ id: saved.id }, { headers: NO_STORE });
}

export async function DELETE(req: Request) {
  const viewer = await getViewer(req);
  if (!viewer.signedIn || !viewer.user) return err(401, "signin", "צריך להתחבר");
  const id = new URL(req.url).searchParams.get("id") || "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return err(400, "invalid", "מזהה לא תקין");
  const ok = await deleteBrandKit(createServiceClient(), viewer.user.id, id);
  return ok ? NextResponse.json({ ok: true }, { headers: NO_STORE }) : err(500, "delete", "המחיקה נכשלה");
}
