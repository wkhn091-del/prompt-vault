import { NextResponse } from "next/server";
import { z } from "zod";
import { dbError, requireOsAdmin } from "@/lib/omek/admin-guard";
import { NO_STORE } from "@/lib/omek/auth";
import { invalidateOsDbCache } from "@/lib/omek/db";
import { ACCESS_TIERS, ASSET_KINDS, PROJECT_TYPES, WORK_STAGES } from "@/lib/omek/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const url = z
  .string()
  .trim()
  .max(1000)
  .refine((v) => v === "" || /^https:\/\//i.test(v), "https only")
  .optional();

const assetSchema = z
  .object({
    kind: z.enum(ASSET_KINDS),
    title: z.string().trim().min(2).max(200),
    summary: z.string().trim().max(600).optional(),
    body: z.string().max(200_000).optional(),
    category: z.string().trim().max(120).optional(),
    project_types: z.array(z.enum(PROJECT_TYPES)).max(8).optional(),
    stages: z.array(z.enum(WORK_STAGES)).max(6).optional(),
    access: z.enum(ACCESS_TIERS).optional(),
    tags: z.array(z.string().trim().max(40)).max(20).optional(),
    href: url,
    video_url: url,
    published: z.boolean().optional(),
  })
  .strict();

const COLUMNS = "id, kind, title, summary, category, project_types, stages, access, tags, href, video_url, published, created_at, updated_at";

/** List admin assets (drafts included). Bodies are not returned in the list. */
export async function GET(req: Request) {
  const g = await requireOsAdmin(req);
  if ("error" in g) return g.error;
  const { data, error } = await g.db.from("vault_assets").select(COLUMNS).order("created_at", { ascending: false }).limit(500);
  if (error) return dbError(error.message);
  return NextResponse.json({ assets: data ?? [] }, { headers: NO_STORE });
}

export async function POST(req: Request) {
  const g = await requireOsAdmin(req);
  if ("error" in g) return g.error;
  const parsed = assetSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "שדות לא תקינים", issues: parsed.error.issues.map((i) => i.path.join(".")) }, { status: 400, headers: NO_STORE });
  const row = { ...parsed.data, href: parsed.data.href || null, video_url: parsed.data.video_url || null, created_by: g.user.id };
  const { data, error } = await g.db.from("vault_assets").insert(row).select(COLUMNS).single();
  if (error) return dbError(error.message);
  invalidateOsDbCache();
  return NextResponse.json({ asset: data }, { headers: NO_STORE });
}

/** Update fields or unpublish. There is no hard delete — unpublish hides it. */
export async function PATCH(req: Request) {
  const g = await requireOsAdmin(req);
  if ("error" in g) return g.error;
  const body = (await req.json().catch(() => null)) as { id?: string } & Record<string, unknown> | null;
  const id = String(body?.id ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Bad id" }, { status: 400, headers: NO_STORE });
  const { id: _omit, ...rest } = body ?? {};
  void _omit;
  const parsed = assetSchema.partial().safeParse(rest);
  if (!parsed.success) return NextResponse.json({ error: "שדות לא תקינים" }, { status: 400, headers: NO_STORE });
  const patch = { ...parsed.data, updated_at: new Date().toISOString() };
  const { data, error } = await g.db.from("vault_assets").update(patch).eq("id", id).select(COLUMNS).single();
  if (error) return dbError(error.message);
  invalidateOsDbCache();
  return NextResponse.json({ asset: data }, { headers: NO_STORE });
}
