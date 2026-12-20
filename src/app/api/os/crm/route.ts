import { NextResponse } from "next/server";
import { NO_STORE } from "@/lib/omek/auth";
import { readCrmLeads } from "@/lib/omek/crm";
import { getViewer } from "@/lib/omek/tiers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Admin-only, read-only lead list for building demos from real CRM leads. */
export async function GET(req: Request) {
  const viewer = await getViewer(req);
  if (viewer.tier !== "admin") {
    return NextResponse.json({ error: "Admin only" }, { status: 403, headers: NO_STORE });
  }
  const result = await readCrmLeads(40);
  return NextResponse.json(result, { headers: NO_STORE });
}
