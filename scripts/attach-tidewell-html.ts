/**
 * Attach Tidewell kit HTML to the vault card (preview_html).
 *   npx tsx --env-file=.env.local scripts/attach-tidewell-html.ts
 */

import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "fs";
import { resolve } from "path";

async function main() {
  const html = readFileSync(
    resolve("public/kits/tidewell/index.html"),
    "utf8",
  );
  if (html.length < 1000) throw new Error("Kit HTML too short");

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!.trim();
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )!.trim();
  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await supabase
    .from("prompts")
    .update({ preview_html: html })
    .eq("slug", "tidewell")
    .select("id, title, slug")
    .single();
  if (error) throw error;
  console.log(`Attached ${html.length} bytes preview_html →`, data);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
