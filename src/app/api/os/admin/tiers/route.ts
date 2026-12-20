import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { dbError, requireOsAdmin } from "@/lib/omek/admin-guard";
import { NO_STORE } from "@/lib/omek/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const g = await requireOsAdmin(req);
  if ("error" in g) return g.error;
  const { data, error } = await g.db
    .from("user_tiers")
    .select("user_id, email, tier, source, expires_at, note, updated_at")
    .order("updated_at", { ascending: false })
    .limit(300);
  if (error) return dbError(error.message);
  return NextResponse.json({ tiers: data ?? [] }, { headers: NO_STORE });
}

const setSchema = z
  .object({
    email: z.string().trim().toLowerCase().email().max(200),
    tier: z.enum(["free", "course", "pro"]),
    expires_at: z.string().datetime().nullable().optional(),
    note: z.string().trim().max(200).optional(),
  })
  .strict();

async function findUserIdByEmail(db: SupabaseClient, email: string) {
  // Paged scan of auth users (admin API has no email filter). Stops on first match.
  for (let page = 1; page <= 20; page += 1) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 200 });
    if (error || !data?.users?.length) return null;
    const hit = data.users.find((u) => (u.email || "").toLowerCase() === email);
    if (hit) return hit.id;
    if (data.users.length < 200) return null;
  }
  return null;
}

/** Set a student's plan by email (the student must have signed in once). */
export async function POST(req: Request) {
  const g = await requireOsAdmin(req);
  if ("error" in g) return g.error;
  const parsed = setSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "אימייל או מסלול לא תקינים" }, { status: 400, headers: NO_STORE });
  const userId = await findUserIdByEmail(g.db, parsed.data.email);
  if (!userId) return NextResponse.json({ error: "לא נמצא משתמש עם האימייל הזה. התלמיד צריך להתחבר פעם אחת קודם." }, { status: 404, headers: NO_STORE });
  const { error } = await g.db.from("user_tiers").upsert({
    user_id: userId,
    email: parsed.data.email,
    tier: parsed.data.tier,
    source: "admin",
    expires_at: parsed.data.expires_at ?? null,
    note: parsed.data.note ?? null,
    updated_by: g.user.id,
    updated_at: new Date().toISOString(),
  });
  if (error) return dbError(error.message);
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
