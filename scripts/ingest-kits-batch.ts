/**
 * Ingest a batch of live HTML kits into the main Vault gallery.
 * Each entry needs public/kits/<slug>/index.html and public/kit-posters/<slug>.jpg.
 *   npx tsx --env-file=.env.local scripts/ingest-kits-batch.ts scripts/data/kits-2026-12-25.json
 */

import { createClient } from "@supabase/supabase-js";
import { createHash } from "crypto";
import { existsSync, readFileSync } from "fs";
import { resolve } from "path";
import { hashNormalized, normalizePromptText } from "../src/lib/extract";
import { DUPLICATE_THRESHOLD, similarityPercent } from "../src/lib/similarity";

type Entry = { slug: string; title: string; category: string; backdrop: string; prompt: string };

async function main() {
  const file = process.argv[2];
  if (!file) throw new Error("Usage: ingest-kits-batch.ts <entries.json>");
  const entries = JSON.parse(readFileSync(resolve(file), "utf8")) as Entry[];

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!.trim(),
    process.env.SUPABASE_SERVICE_ROLE_KEY!.trim(),
    { auth: { persistSession: false, autoRefreshToken: false } },
  );

  const { data: existing, error: listErr } = await supabase
    .from("prompts")
    .select("id, title, slug, prompt_text, normalized_hash");
  if (listErr) throw listErr;
  const batchSlugs = new Set(entries.map((e) => e.slug));

  for (const e of entries) {
    const kitPath = resolve(`public/kits/${e.slug}/index.html`);
    const posterPath = resolve(`public/kit-posters/${e.slug}.jpg`);
    if (!existsSync(kitPath) || !existsSync(posterPath)) throw new Error(`Missing kit or poster for ${e.slug}`);

    const norm = normalizePromptText(e.prompt);
    const hash = hashNormalized(norm);
    let existingId: string | null = null;
    let skip = false;
    for (const row of existing ?? []) {
      if (row.slug?.toLowerCase() === e.slug || row.title.trim().toLowerCase() === e.title.toLowerCase()) {
        existingId = row.id;
        break;
      }
      // The batch's own rows are siblings by design (same tour template), not duplicates.
      if (batchSlugs.has(row.slug)) continue;
      if (row.normalized_hash === hash || similarityPercent(norm, normalizePromptText(row.prompt_text)) >= DUPLICATE_THRESHOLD) {
        console.log(`Skipped ${e.slug}: duplicate of ${row.title}`);
        skip = true;
        break;
      }
    }
    if (skip) continue;

    const poster = readFileSync(posterPath);
    const path = `${createHash("sha1").update(poster).digest("hex").slice(0, 20)}.jpg`;
    const { error: upErr } = await supabase.storage
      .from("previews")
      .upload(path, poster, { contentType: "image/jpeg", upsert: true, cacheControl: "31536000" });
    if (upErr) throw upErr;

    const payload = {
      title: e.title,
      slug: e.slug,
      category: e.category,
      prompt_text: e.prompt,
      media_url: supabase.storage.from("previews").getPublicUrl(path).data.publicUrl,
      media_type: "image",
      preview_html: readFileSync(kitPath, "utf8"),
      backdrop_color: e.backdrop,
      normalized_hash: hash,
      is_premium: false,
      price: 0,
    };

    const query = existingId
      ? supabase.from("prompts").update(payload).eq("id", existingId)
      : supabase.from("prompts").insert(payload);
    const { data, error } = await query.select("id, title, slug").single();
    if (error) throw error;
    console.log(existingId ? "Updated:" : "Inserted:", data.title, `(${data.slug})`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
