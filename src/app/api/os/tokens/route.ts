import { NextResponse } from "next/server";
import { z } from "zod";
import { NO_STORE } from "@/lib/omek/auth";
import { listPersonalTokens, mintPersonalToken, revokePersonalToken } from "@/lib/omek/personal-tokens";
import { canUsePersonalMcp, getViewer } from "@/lib/omek/tiers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Personal MCP tokens for Cursor / Claude Code (Pro). */
export async function GET(req: Request) {
  const v = await getViewer(req);
  if (!v.user) return NextResponse.json({ error: "צריך להתחבר" }, { status: 401, headers: NO_STORE });
  return NextResponse.json({ tokens: await listPersonalTokens(v.user.id), allowed: canUsePersonalMcp(v.tier) }, { headers: NO_STORE });
}

export async function POST(req: Request) {
  const v = await getViewer(req);
  if (!v.user) return NextResponse.json({ error: "צריך להתחבר" }, { status: 401, headers: NO_STORE });
  if (!canUsePersonalMcp(v.tier)) return NextResponse.json({ error: "upgrade", required: "pro" }, { status: 403, headers: NO_STORE });
  const parsed = z.object({ label: z.string().trim().max(60).optional() }).safeParse(await req.json().catch(() => ({})));
  const label = parsed.success ? parsed.data.label ?? "Cursor" : "Cursor";
  const existing = await listPersonalTokens(v.user.id);
  if (existing.length >= 5) return NextResponse.json({ error: "אפשר עד 5 טוקנים פעילים" }, { status: 400, headers: NO_STORE });
  const minted = await mintPersonalToken(v.user.id, label);
  if (!minted) return NextResponse.json({ error: "יצירת הטוקן נכשלה" }, { status: 500, headers: NO_STORE });
  // The raw token is returned exactly once.
  return NextResponse.json(minted, { headers: NO_STORE });
}

export async function DELETE(req: Request) {
  const v = await getViewer(req);
  if (!v.user) return NextResponse.json({ error: "צריך להתחבר" }, { status: 401, headers: NO_STORE });
  const id = new URL(req.url).searchParams.get("id") || "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Bad id" }, { status: 400, headers: NO_STORE });
  const ok = await revokePersonalToken(v.user.id, id);
  return NextResponse.json({ ok }, { status: ok ? 200 : 500, headers: NO_STORE });
}
