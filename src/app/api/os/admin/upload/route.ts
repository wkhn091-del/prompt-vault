import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { z } from "zod";
import { dbError, requireOsAdmin } from "@/lib/omek/admin-guard";
import { NO_STORE } from "@/lib/omek/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BUCKET = "vault-videos";

/**
 * Mint a one-time signed upload URL for a tutorial video (admin only).
 * The browser uploads straight to Supabase Storage; no file passes through here.
 */
export async function POST(req: Request) {
  const g = await requireOsAdmin(req);
  if ("error" in g) return g.error;
  const parsed = z
    .object({ filename: z.string().trim().min(3).max(160), contentType: z.enum(["video/mp4", "video/webm", "video/quicktime", "image/jpeg", "image/png", "image/webp"]) })
    .safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "קובץ לא נתמך" }, { status: 400, headers: NO_STORE });
  const ext = parsed.data.filename.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "mp4";
  const path = `${new Date().toISOString().slice(0, 10)}/${randomBytes(8).toString("hex")}.${ext}`;
  const { data, error } = await g.db.storage.from(BUCKET).createSignedUploadUrl(path);
  if (error || !data) return dbError(error?.message || "upload url failed");
  const { data: pub } = g.db.storage.from(BUCKET).getPublicUrl(path);
  return NextResponse.json({ bucket: BUCKET, path: data.path, token: data.token, publicUrl: pub.publicUrl }, { headers: NO_STORE });
}
