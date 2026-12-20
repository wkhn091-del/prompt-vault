import { NextResponse } from "next/server";
import { z } from "zod";
import { dbError, requireOsAdmin } from "@/lib/omek/admin-guard";
import { NO_STORE } from "@/lib/omek/auth";
import { generateAccessCode, hashCode } from "@/lib/omek/codes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const g = await requireOsAdmin(req);
  if ("error" in g) return g.error;
  const { data, error } = await g.db
    .from("access_codes")
    .select("code_hash, label, tier, duration_days, max_uses, uses, expires_at, active, created_at")
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) return dbError(error.message);
  return NextResponse.json({ codes: data ?? [] }, { headers: NO_STORE });
}

const createSchema = z
  .object({
    tier: z.enum(["course", "pro"]),
    label: z.string().trim().max(80).optional(),
    max_uses: z.number().int().min(1).max(1000).optional(),
    duration_days: z.number().int().min(1).max(3650).nullable().optional(),
    expires_at: z.string().datetime().nullable().optional(),
  })
  .strict();

/** Create a code. The plain code is returned once; only its hash is stored. */
export async function POST(req: Request) {
  const g = await requireOsAdmin(req);
  if ("error" in g) return g.error;
  const parsed = createSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "שדות לא תקינים" }, { status: 400, headers: NO_STORE });
  const code = generateAccessCode();
  const { error } = await g.db.from("access_codes").insert({
    code_hash: hashCode(code),
    tier: parsed.data.tier,
    label: parsed.data.label ?? null,
    max_uses: parsed.data.max_uses ?? 1,
    duration_days: parsed.data.duration_days ?? null,
    expires_at: parsed.data.expires_at ?? null,
    created_by: g.user.id,
  });
  if (error) return dbError(error.message);
  return NextResponse.json({ code }, { headers: NO_STORE });
}

/** Activate / deactivate a code. */
export async function PATCH(req: Request) {
  const g = await requireOsAdmin(req);
  if ("error" in g) return g.error;
  const parsed = z.object({ code_hash: z.string().regex(/^[0-9a-f]{64}$/), active: z.boolean() }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Bad request" }, { status: 400, headers: NO_STORE });
  const { error } = await g.db.from("access_codes").update({ active: parsed.data.active }).eq("code_hash", parsed.data.code_hash);
  if (error) return dbError(error.message);
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
