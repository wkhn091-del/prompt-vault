import { NextResponse } from "next/server";
import { finishOAuth, listTools } from "@/lib/omek/hub/mcp";
import { requestOrigin } from "@/lib/omek/hub/route";
import { getConnectorByState, updateConnector } from "@/lib/omek/hub/store";
import { getViewer } from "@/lib/omek/tiers";
import { clientIp, rateLimitAsync } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** OAuth redirect target for MCP connectors. The one-time state binds the request to its connector row. */
export async function GET(req: Request) {
  const origin = requestOrigin(req);
  const back = (q: string) => NextResponse.redirect(`${origin}/ai?${q}`, { headers: { "Cache-Control": "no-store" } });
  const limit = await rateLimitAsync(`hub-oauth-ip:${clientIp(req)}`, 20, 60_000);
  if (!limit.ok) return back("connect_error=slow_down");

  const params = new URL(req.url).searchParams;
  const state = params.get("state") ?? "";
  const code = params.get("code") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(state)) return back("connect_error=state");
  const row = await getConnectorByState(state);
  if (!row) return back("connect_error=state");
  await updateConnector(row.id, { oauthState: null });
  if (params.get("error") || !code) {
    await updateConnector(row.id, { status: "error" });
    return back(`connect_error=denied&name=${encodeURIComponent(row.name)}`);
  }
  const viewer = await getViewer(req);
  if (viewer.user && viewer.user.id !== row.userId) return back("connect_error=user");

  try {
    await finishOAuth(row, origin, code, params.get("iss") ?? undefined);
    await listTools(row, origin, true);
    return back(`connected=${encodeURIComponent(row.name)}`);
  } catch {
    await updateConnector(row.id, { status: "error" });
    return back(`connect_error=token&name=${encodeURIComponent(row.name)}`);
  }
}
