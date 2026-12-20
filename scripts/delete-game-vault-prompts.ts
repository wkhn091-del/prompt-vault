/**
 * Remove game-* / category משחקים prompts from Vault (Supabase) only.
 * Academy packs + sites-bodies stay untouched.
 *
 *   npx tsx --env-file=.env.local scripts/delete-game-vault-prompts.ts
 *   npx tsx --env-file=.env.local scripts/delete-game-vault-prompts.ts --apply
 */
import { createClient } from "@supabase/supabase-js";

function argFlag(name: string): boolean {
  return process.argv.includes(name);
}
function env(name: string, optional = false): string {
  const v = process.env[name]?.trim() ?? "";
  if (!v && !optional) throw new Error(`Missing ${name}`);
  return v;
}

async function main() {
  const apply = argFlag("--apply");
  const url = env("NEXT_PUBLIC_SUPABASE_URL");
  const key =
    env("SUPABASE_SERVICE_ROLE_KEY", true) ||
    env("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const byId = new Map<
    string,
    { id: string; slug: string; title: string; category: string }
  >();

  const { data: likeRows, error: likeErr } = await supabase
    .from("prompts")
    .select("id, slug, title, category")
    .like("slug", "game-%");
  if (likeErr) throw likeErr;
  for (const r of likeRows ?? []) byId.set(r.id, r);

  const { data: catRows, error: catErr } = await supabase
    .from("prompts")
    .select("id, slug, title, category")
    .eq("category", "משחקים");
  if (catErr) throw catErr;
  for (const r of catRows ?? []) byId.set(r.id, r);

  const toDelete = [...byId.values()];
  console.log(`Mode: ${apply ? "APPLY" : "DRY-RUN"}`);
  console.log(`Would delete from Vault: ${toDelete.length}`);
  for (const r of toDelete) {
    console.log(`- ${r.slug} | ${r.category} | ${r.title}`);
  }

  if (!apply) {
    console.log("Dry-run only. Re-run with --apply to delete.");
    return;
  }

  let deleted = 0;
  const ids = toDelete.map((r) => r.id);
  const chunk = 50;
  for (let i = 0; i < ids.length; i += chunk) {
    const slice = ids.slice(i, i + chunk);
    const { error: delErr, count } = await supabase
      .from("prompts")
      .delete({ count: "exact" })
      .in("id", slice);
    if (delErr) throw delErr;
    deleted += count ?? slice.length;
    console.log(`Deleted chunk ${Math.floor(i / chunk) + 1}: ${count ?? slice.length}`);
  }
  console.log(`Done. Deleted ${deleted} Vault rows. Academy untouched.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
