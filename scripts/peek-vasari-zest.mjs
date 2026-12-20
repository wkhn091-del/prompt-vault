import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "fs";

const env = Object.fromEntries(
  readFileSync(".env.local", "utf8")
    .split(/\n/)
    .filter((l) => l && !l.startsWith("#") && l.includes("="))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
    }),
);

const s = createClient(
  env.NEXT_PUBLIC_SUPABASE_URL,
  env.SUPABASE_SERVICE_ROLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
);

const { data, error } = await s
  .from("prompts")
  .select("id,title,slug,category,media_type,media_url,prompt_text,created_at")
  .order("created_at", { ascending: true });

if (error) throw error;

data.forEach((r, i) => {
  console.log(
    String(i + 1).padStart(2),
    r.title.slice(0, 28).padEnd(28),
    r.slug.slice(0, 22).padEnd(22),
    (r.media_type || "-").padEnd(12),
  );
});

const focus = data.filter((r) =>
  /vasari|zest|teacup|jack|citrus|lemon/i.test(
    `${r.title} ${r.slug} ${r.prompt_text?.slice(0, 500) || ""}`,
  ),
);

for (const r of focus) {
  console.log("\n===", r.title, r.slug, "===");
  console.log("media", r.media_type, r.media_url);
  console.log("prompt head:\n", r.prompt_text?.slice(0, 400));
  console.log(
    "mentions zestwell?",
    /zestwell|teacup|citrus season/i.test(r.prompt_text || ""),
  );
  console.log(
    "mentions vasari?",
    /vasari|vhs|film archive/i.test(r.prompt_text || ""),
  );
}
