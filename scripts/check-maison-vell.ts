import { createClient } from "@supabase/supabase-js";

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!.trim();
  const sb = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await sb
    .from("prompts")
    .select("id, title, slug, category, created_at, preview_html")
    .order("created_at", { ascending: false });
  if (error) throw error;
  const rows = data ?? [];
  console.log(
    "top12",
    rows.slice(0, 12).map((r, i) => ({
      n: i + 1,
      title: r.title,
      slug: r.slug,
      cat: r.category,
      html: (r.preview_html as string | null)?.length ?? 0,
    })),
  );
  const hits = rows.filter((r) =>
    /maison|vell/i.test(`${r.title} ${r.slug}`),
  );
  console.log(
    "maison hits",
    hits.map((r) => ({
      id: r.id,
      title: r.title,
      slug: r.slug,
      html: (r.preview_html as string | null)?.length ?? 0,
    })),
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
