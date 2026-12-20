import { NextResponse } from "next/server";
import { z } from "zod";
import { dbError, requireOsAdmin } from "@/lib/omek/admin-guard";
import { NO_STORE } from "@/lib/omek/auth";
import { invalidateOsDbCache } from "@/lib/omek/db";
import { findEntry } from "@/lib/omek/index";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const linkSchema = z.object({ video_id: z.string().min(3).max(200), asset_id: z.string().min(3).max(200) }).strict();

/** Connect a tutorial to a format/skill (works for static and admin assets). */
export async function POST(req: Request) {
  const g = await requireOsAdmin(req);
  if ("error" in g) return g.error;
  const parsed = linkSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Bad link" }, { status: 400, headers: NO_STORE });
  const [video, asset] = await Promise.all([findEntry(parsed.data.video_id), findEntry(parsed.data.asset_id)]);
  if (!video || video.kind !== "video") return NextResponse.json({ error: "הסרטון לא נמצא" }, { status: 404, headers: NO_STORE });
  if (!asset || asset.kind === "video") return NextResponse.json({ error: "החומר לא נמצא" }, { status: 404, headers: NO_STORE });
  const { error } = await g.db.from("vault_asset_links").upsert(parsed.data);
  if (error) return dbError(error.message);
  invalidateOsDbCache();
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}

/** Remove a link (only the link row — the assets themselves stay). */
export async function DELETE(req: Request) {
  const g = await requireOsAdmin(req);
  if ("error" in g) return g.error;
  const p = new URL(req.url).searchParams;
  const parsed = linkSchema.safeParse({ video_id: p.get("video_id"), asset_id: p.get("asset_id") });
  if (!parsed.success) return NextResponse.json({ error: "Bad link" }, { status: 400, headers: NO_STORE });
  const { error } = await g.db.from("vault_asset_links").delete().match(parsed.data);
  if (error) return dbError(error.message);
  invalidateOsDbCache();
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
