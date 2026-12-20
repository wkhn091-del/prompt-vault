import { NextResponse } from "next/server";
import { NO_STORE } from "@/lib/omek/auth";
import { findEntry, forViewer, getFullIndex } from "@/lib/omek/index";
import { tierAllows } from "@/lib/omek/taxonomy";
import { getViewer } from "@/lib/omek/tiers";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

/**
 * One asset + its linked videos/formats. `?body=1` returns the protected
 * copy text — only when the viewer's tier allows it. The UI never renders it.
 */
export async function GET(req: Request, ctx: Ctx) {
  const { id: rawId } = await ctx.params;
  const id = decodeURIComponent(rawId).slice(0, 200);
  const wantsBody = new URL(req.url).searchParams.get("body") === "1";

  const limited = rateLimit(`os-asset:${clientIp(req)}`, wantsBody ? 40 : 120, 60_000);
  if (!limited.ok) {
    return NextResponse.json({ error: "Rate limit" }, { status: 429, headers: NO_STORE });
  }

  const [viewer, entry] = await Promise.all([getViewer(req), findEntry(id)]);
  if (!entry) {
    return NextResponse.json({ error: "Not found" }, { status: 404, headers: NO_STORE });
  }

  const allowed = tierAllows(viewer.tier, entry.access);
  if (wantsBody) {
    if (!viewer.signedIn) {
      return NextResponse.json({ error: "Sign in required" }, { status: 401, headers: NO_STORE });
    }
    if (!allowed) {
      return NextResponse.json(
        { error: "Upgrade required", required: entry.access },
        { status: 403, headers: NO_STORE },
      );
    }
    const body = entry.body();
    if (!body) {
      return NextResponse.json({ error: "No copy text" }, { status: 404, headers: NO_STORE });
    }
    return NextResponse.json({ id: entry.id, body }, { headers: NO_STORE });
  }

  const all = await getFullIndex();
  const byId = new Map(all.map((e) => [e.id, e]));
  const related = entry.related
    .map((rid) => byId.get(rid))
    .filter((e): e is NonNullable<typeof e> => Boolean(e))
    .map((e) => forViewer(e, viewer.tier));

  return NextResponse.json(
    { asset: forViewer(entry, viewer.tier), related },
    { headers: NO_STORE },
  );
}
