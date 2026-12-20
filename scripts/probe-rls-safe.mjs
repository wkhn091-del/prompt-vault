/** Safer follow-up: confirm view grants without mutating real content permanently. */
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const env = Object.fromEntries(
  readFileSync(join(root, ".env.local"), "utf8")
    .split(/\r?\n/)
    .filter((l) => l && !l.startsWith("#"))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i), l.slice(i + 1).trim()];
    }),
);
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const anon = createClient(url, env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
const svc = createClient(url, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const { data: row } = await svc
  .from("prompts")
  .select("id, slug, backdrop_color")
  .eq("slug", "facet-glass-hero")
  .single();

const before = row.backdrop_color;
const marker = before === "#050507" ? "#050508" : "#050507";

const upd = await anon
  .from("public_prompts")
  .update({ backdrop_color: marker })
  .eq("id", row.id)
  .select("id, backdrop_color");
console.log(
  "anon_update_view",
  upd.error?.message || `modified=${upd.data?.length} color=${upd.data?.[0]?.backdrop_color}`,
);

// revert immediately via service role
await svc.from("prompts").update({ backdrop_color: before }).eq("id", row.id);
const check = await svc
  .from("prompts")
  .select("backdrop_color")
  .eq("id", row.id)
  .single();
console.log("reverted", check.data?.backdrop_color === before);

const del = await anon
  .from("public_prompts")
  .delete()
  .eq("id", "00000000-0000-0000-0000-ffffffffffff")
  .select("id");
console.log(
  "anon_delete_view_nonexistent",
  del.error?.message || `rows=${del.data?.length ?? 0}`,
);

const { data: embers } = await svc
  .from("prompts")
  .select("id, slug")
  .eq("slug", "embers-foundry")
  .maybeSingle();
console.log("embers_restored", !!embers?.id);
