/**
 * Ingest Frostgate Kitchen into the main Vault as a live HTML card.
 *   npx tsx --env-file=.env.local scripts/ingest-frostgate.ts
 */

import { createClient } from "@supabase/supabase-js";
import { existsSync, readFileSync } from "fs";
import { resolve } from "path";
import {
  hashNormalized,
  normalizePromptText,
} from "../src/lib/extract";
import {
  DUPLICATE_THRESHOLD,
  similarityPercent,
} from "../src/lib/similarity";

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!.trim();
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )!.trim();
  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const promptPath = resolve("scripts/data/frostgate-prompt.md");
  const kitPath = resolve("public/kits/frostgate/index.html");
  if (!existsSync(promptPath) || !existsSync(kitPath)) {
    throw new Error("Missing frostgate prompt note or kit HTML");
  }

  const promptText = readFileSync(promptPath, "utf8");
  const previewHtml = readFileSync(kitPath, "utf8");
  const title = "Frostgate Kitchen";
  const slug = "frostgate";
  const norm = normalizePromptText(promptText);
  const hash = hashNormalized(norm);

  const { data: existing } = await supabase
    .from("prompts")
    .select("id, title, slug, prompt_text, normalized_hash");

  let existingId: string | null = null;
  for (const row of existing ?? []) {
    const sameName =
      row.title.trim().toLowerCase() === title.toLowerCase() ||
      row.slug.trim().toLowerCase() === slug;
    if (sameName) {
      existingId = row.id;
      break;
    }
    if (row.normalized_hash === hash) {
      console.log(`Skipped duplicate (exact hash): ${row.title}`);
      return;
    }
    const sim = similarityPercent(norm, normalizePromptText(row.prompt_text));
    if (sim >= DUPLICATE_THRESHOLD) {
      console.log(`Skipped duplicate: ${row.title} (${sim}%)`);
      return;
    }
  }

  const payload = {
    title,
    slug,
    category: "Hero",
    prompt_text: promptText,
    media_url: null,
    media_type: "live_preview" as const,
    preview_html: previewHtml,
    backdrop_color: "#C3C3CD",
    normalized_hash: hash,
    is_premium: false,
    price: 0,
  };

  if (existingId) {
    const { data, error } = await supabase
      .from("prompts")
      .update(payload)
      .eq("id", existingId)
      .select("id, title, slug, category, media_type")
      .single();
    if (error) throw error;
    console.log("Updated:", data);
  } else {
    const { data, error } = await supabase
      .from("prompts")
      .insert(payload)
      .select("id, title, slug, category, media_type")
      .single();
    if (error) throw error;
    console.log("Inserted:", data);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
