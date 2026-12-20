import "server-only";
import { NextResponse } from "next/server";
import { createServiceClient, hasSupabaseEnv } from "@/lib/supabase";
import { NO_STORE } from "./auth";
import { getViewer } from "./tiers";

/** Admin gate for /api/os/admin/* — returns the service client or an error response. */
export async function requireOsAdmin(req: Request) {
  const viewer = await getViewer(req);
  if (viewer.tier !== "admin" || !viewer.user) {
    return { error: NextResponse.json({ error: "Admin only" }, { status: 403, headers: NO_STORE }) } as const;
  }
  if (!hasSupabaseEnv() || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return {
      error: NextResponse.json({ error: "Supabase service role is not configured" }, { status: 503, headers: NO_STORE }),
    } as const;
  }
  return { db: createServiceClient(), user: viewer.user } as const;
}

export function dbError(message: string, status = 400) {
  const hint = /relation .* does not exist|schema cache/i.test(message)
    ? "צריך להריץ את המיגרציה supabase/migrations/20261220120000_omek_os.sql"
    : message;
  return NextResponse.json({ error: hint }, { status, headers: NO_STORE });
}
