/**
 * Re-attach every public/kits/<slug>/index.html to matching prompts.preview_html by slug.
 *   npx tsx --env-file=.env.local scripts/attach-all-kit-html.ts
 */

import { createClient } from "@supabase/supabase-js";
import { existsSync, readdirSync, readFileSync } from "fs";
import { join, resolve } from "path";

const SKIP = new Set([
  "barber-kit",
  "barber-room-3d",
  "motion-kit-1",
  "motion-kit-2",
  "motion-kit-3-scenes",
  "motion-kit-3-showcase",
  "motion-kit-4",
  "ocean-live",
  "premium-heroes",
  "premium-sites",
  "six-heroes",
]);

async function main() {
  const kitsRoot = resolve("public/kits");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!.trim();
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )!.trim();
  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const dirs = readdirSync(kitsRoot, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !SKIP.has(d.name))
    .map((d) => d.name)
    .sort();

  let updated = 0;
  let missing = 0;
  let skippedShort = 0;

  for (const slug of dirs) {
    const htmlPath = join(kitsRoot, slug, "index.html");
    if (!existsSync(htmlPath)) {
      console.warn(`skip ${slug}: no index.html`);
      continue;
    }
    const html = readFileSync(htmlPath, "utf8");
    if (html.length < 500) {
      skippedShort++;
      console.warn(`skip ${slug}: HTML too short (${html.length})`);
      continue;
    }

    const { data, error } = await supabase
      .from("prompts")
      .update({ preview_html: html })
      .eq("slug", slug)
      .select("id, title, slug");

    if (error) {
      console.error(`fail ${slug}:`, error.message);
      continue;
    }
    if (!data?.length) {
      missing++;
      console.warn(`no prompt row for slug=${slug}`);
      continue;
    }
    updated += data.length;
    console.log(
      `ok ${slug}: ${html.length} bytes → ${data.map((r) => r.title).join(", ")}`,
    );
  }

  console.log(
    `\nDone. updated=${updated} missingSlug=${missing} skippedShort=${skippedShort}`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
