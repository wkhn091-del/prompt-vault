/**
 * Sites #6 had Leon Vasari + Zestwell mixed. Keep them as two separate cards
 * with the correct preview videos.
 *
 *   npx tsx --env-file=.env.local scripts/fix-sites-6-split.ts
 */

import { createClient } from "@supabase/supabase-js";
import { createHash } from "crypto";
import { readFileSync } from "fs";
import { resolve } from "path";

async function uploadVideo(
  supabase: ReturnType<typeof createClient>,
  filePath: string,
) {
  const buffer = readFileSync(resolve(filePath));
  const path = `${createHash("sha1").update(buffer).digest("hex").slice(0, 20)}.mp4`;
  const { error: upErr } = await supabase.storage.from("previews").upload(path, buffer, {
    contentType: "video/mp4",
    upsert: true,
    cacheControl: "31536000",
  });
  if (upErr) throw upErr;
  return supabase.storage.from("previews").getPublicUrl(path).data.publicUrl;
}

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!.trim();
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )!.trim();
  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const zestUrl = await uploadVideo(
    supabase,
    "scripts/data/zestwell-product-reference.mp4",
  );
  const vasariUrl = await uploadVideo(
    supabase,
    "scripts/data/leon-vasari-reference.mp4",
  );

  const { data: zest, error: zestErr } = await supabase
    .from("prompts")
    .update({ media_url: zestUrl, media_type: "video" })
    .eq("slug", "zestwell")
    .select("id, title, slug, media_url")
    .single();
  if (zestErr) throw zestErr;

  const { data: vasari, error: vasariErr } = await supabase
    .from("prompts")
    .update({ media_url: vasariUrl, media_type: "video" })
    .eq("slug", "leon-vasari")
    .select("id, title, slug, media_url")
    .single();
  if (vasariErr) throw vasariErr;

  console.log("Zestwell:", zest);
  console.log("Leon Vasari:", vasari);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
