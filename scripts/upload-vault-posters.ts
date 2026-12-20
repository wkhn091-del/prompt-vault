/**
 * Upload card posters for Vault kits and attach media_url.
 *   npx tsx --env-file=.env.local scripts/upload-vault-posters.ts
 */
import { createClient } from "@supabase/supabase-js";
import { createHash } from "crypto";
import { existsSync, readFileSync } from "fs";
import { resolve } from "path";

const kits = [
  { slug: "berrywell", poster: "scripts/data/berrywell-poster.jpg", backdrop: "#C8577A" },
  { slug: "moo-moo", poster: "scripts/data/moo-moo-poster.jpg", backdrop: "#F7FAFF" },
  { slug: "helio-co", poster: "scripts/data/helio-co-poster.jpg", backdrop: "#EEEBE2" },
  { slug: "frostgate", poster: "scripts/data/frostgate-poster.jpg", backdrop: "#C3C3CD" },
] as const;

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!.trim();
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )!.trim();
  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  for (const kit of kits) {
    const posterPath = resolve(kit.poster);
    if (!existsSync(posterPath)) {
      console.error(`Missing poster: ${kit.poster}`);
      continue;
    }
    const buffer = readFileSync(posterPath);
    if (buffer.byteLength < 8_000) {
      console.error(`Poster too small for ${kit.slug}: ${buffer.byteLength}`);
      continue;
    }
    const path = `${createHash("sha1").update(buffer).digest("hex").slice(0, 20)}.jpg`;
    console.log(`↑ ${kit.slug} ${buffer.byteLength} → previews/${path}`);
    const { error: upErr } = await supabase.storage
      .from("previews")
      .upload(path, buffer, {
        contentType: "image/jpeg",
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
        backdrop_color: kit.backdrop,
      })
      .eq("slug", kit.slug)
      .select("id, title, slug, media_type, media_url")
      .single();
    if (error) throw error;
    console.log("  updated:", data);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
