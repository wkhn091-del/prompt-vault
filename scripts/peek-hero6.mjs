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
  .select(
    "id,title,slug,category,media_type,media_url,preview_html,prompt_text,created_at",
  )
  .ilike("category", "%Hero%")
  .order("created_at", { ascending: true });

if (error) throw error;

console.log("Hero count", data.length);
data.forEach((r, i) => {
  const ph = r.preview_html?.length || 0;
  const zest = /zestwell|teacup|citrus/i.test(
    `${r.prompt_text || ""} ${r.preview_html || ""} ${r.title}`,
  );
  console.log(
    `#${i + 1}`,
    r.title,
    r.slug,
    "preview_html=",
    ph,
    "zest?",
    zest,
  );
});

const lv = data.find((r) => r.slug === "leon-vasari");
if (lv) {
  console.log("\nLeon Vasari id", lv.id);
  console.log("preview_html sample", (lv.preview_html || "").slice(0, 300));
  console.log(
    "prompt has teacup",
    /teacup|zestwell/i.test(lv.prompt_text || ""),
  );
}
