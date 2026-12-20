import { createClient } from "@supabase/supabase-js";

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!.trim();
  const sb = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await sb
    .from("prompts")
    .select("id, title, slug, category, preview_html")
    .or("title.ilike.%freight%,slug.ilike.%freight%");
  if (error) throw error;
  for (const row of data ?? []) {
    console.log({
      id: row.id,
      title: row.title,
      slug: row.slug,
      category: row.category,
      htmlLen: (row.preview_html as string | null)?.length ?? 0,
    });
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
