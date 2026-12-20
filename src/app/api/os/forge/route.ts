import { NextResponse } from "next/server";
import { NO_STORE } from "@/lib/omek/auth";
import { compileBlueprint } from "@/lib/omek/forge";
import { forgeSchema } from "@/lib/omek/forge-schema";
import { canForge, forgeIsPreviewOnly, getViewer } from "@/lib/omek/tiers";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Module 2 — compile a full build package (prompt + rules + roadmap + QA gate). */
export async function POST(req: Request) {
  const limited = rateLimit(`os-forge:${clientIp(req)}`, 20, 60_000);
  if (!limited.ok) {
    return NextResponse.json({ error: "יותר מדי בקשות, נסו שוב בעוד דקה" }, { status: 429, headers: NO_STORE });
  }
  const viewer = await getViewer(req);
  if (!viewer.signedIn) {
    return NextResponse.json({ error: "צריך להתחבר" }, { status: 401, headers: NO_STORE });
  }

  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "Bad JSON" }, { status: 400, headers: NO_STORE });
  }
  const parsed = forgeSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "חסרים פרטים", issues: parsed.error.issues.map((i) => i.path.join(".")) },
      { status: 400, headers: NO_STORE },
    );
  }
  if (!canForge(viewer.tier, parsed.data.type)) {
    return NextResponse.json(
      { error: "upgrade", required: "pro" },
      { status: 403, headers: NO_STORE },
    );
  }

  const blueprint = await compileBlueprint(parsed.data, viewer.tier, {
    preview: forgeIsPreviewOnly(viewer.tier),
  });
  return NextResponse.json(blueprint, { headers: NO_STORE });
}
