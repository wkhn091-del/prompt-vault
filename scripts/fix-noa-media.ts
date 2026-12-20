/**
 * Replace Noa Ellsworth card media with a fresh correct screenshot.
 *   npx tsx --env-file=.env.local scripts/fix-noa-media.ts
 */

import { createClient } from "@supabase/supabase-js";
import { createHash } from "crypto";
import { existsSync, readFileSync } from "fs";
import { resolve } from "path";

async function main() {
  const pngPath = resolve("scripts/data/noa-ellsworth-reference.png");
  if (!existsSync(pngPath)) throw new Error("Missing reference PNG");

  const buffer = readFileSync(pngPath);
  // Sanity: Hiven card is warm brown; Noa night bg is near-black. Reject tiny files.
  if (buffer.byteLength < 50_000) {
    throw new Error(`Reference too small (${buffer.byteLength})`);
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!.trim();
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )!.trim();
  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const path = `${createHash("sha1").update(buffer).digest("hex").slice(0, 20)}.png`;
  console.log(`Uploading ${buffer.byteLength} bytes → previews/${path}`);
  const { error: upErr } = await supabase.storage
    .from("previews")
    .upload(path, buffer, {
      contentType: "image/png",
      upsert: true,
      cacheControl: "31536000",
    });
  if (upErr) throw upErr;

  const mediaUrl = supabase.storage.from("previews").getPublicUrl(path).data
    .publicUrl;

  const { data, error } = await supabase
    .from("prompts")
    .update({
      media_url: mediaUrl,
      media_type: "image",
      backdrop_color: "#0f110d",
    })
    .eq("slug", "noa-ellsworth")
    .select("id, title, slug, media_url")
    .single();
  if (error) throw error;
  console.log("Updated:", data);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
