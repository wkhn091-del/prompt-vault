import { NextResponse } from "next/server";
import { z } from "zod";
import { NO_STORE } from "@/lib/omek/auth";
import { compilePlan } from "@/lib/omek/planner";
import { PLANNER_TOOLS, productById } from "@/lib/omek/planner-catalog";
import { canForge, forgeIsPreviewOnly, getViewer } from "@/lib/omek/tiers";
import { clientIp, rateLimitAsync } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const text = (max: number) => z.string().trim().max(max).optional();

const schema = z.object({
  productId: z.string().max(40),
  business: z.object({
    name: text(80),
    field: text(200),
    city: text(200),
    audience: text(200),
    goal: text(200),
    description: z.string().trim().min(3).max(1200),
  }),
  styles: z.array(z.string().max(30)).max(4).default([]),
  colors: text(120),
  reference: text(200),
  features: z.array(z.string().max(40)).max(20).default([]),
  tool: z.enum(PLANNER_TOOLS),
});

/** The planner: a client brief in, a full build package out. */
export async function POST(req: Request) {
  const limited = await rateLimitAsync(`os-planner:${clientIp(req)}`, 20, 60_000);
  if (!limited.ok) return NextResponse.json({ error: "יותר מדי בקשות, נסו שוב בעוד דקה" }, { status: 429, headers: NO_STORE });

  const viewer = await getViewer(req);
  if (!viewer.signedIn) return NextResponse.json({ error: "צריך להתחבר" }, { status: 401, headers: NO_STORE });

  let parsed;
  try {
    parsed = schema.safeParse(await req.json());
  } catch {
    return NextResponse.json({ error: "בקשה לא תקינה" }, { status: 400, headers: NO_STORE });
  }
  if (!parsed.success) return NextResponse.json({ error: "חסרים פרטים" }, { status: 400, headers: NO_STORE });

  const product = productById(parsed.data.productId);
  if (!product) return NextResponse.json({ error: "סוג פרויקט לא מוכר" }, { status: 400, headers: NO_STORE });

  const full = !forgeIsPreviewOnly(viewer.tier) && canForge(viewer.tier, product.type);
  const pkg = await compilePlan(parsed.data, viewer.tier, { preview: !full });
  if (!pkg) return NextResponse.json({ error: "סוג פרויקט לא מוכר" }, { status: 400, headers: NO_STORE });
  return NextResponse.json(
    { ...pkg, upgradeTo: full ? null : viewer.tier === "free" && canForge("course", product.type) ? "course" : "pro" },
    { headers: NO_STORE },
  );
}
