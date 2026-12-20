/**
 * One-shot: insert Academy entries matching by slug/id only
 * (no title-near / prompt-opening — for batches with shared Hebrew wrappers).
 *
 *   npx tsx --env-file=.env.local scripts/import-academy-slug-only.ts --entries <path> --apply
 */
import { createHash } from "crypto";
import fs from "fs";
import path from "path";
import { createClient } from "@supabase/supabase-js";

type Entry = {
  id: string | null;
  title: string;
  slug: string;
  category: string;
  promptText: string;
  mediaUrl: string | null;
  mediaType: string | null;
  previewHtml: string | null;
  backdropColor: string | null;
  isPremium: boolean | null;
  price: number | null;
  _import?: Record<string, unknown>;
};

function argFlag(name: string): boolean {
  return process.argv.includes(name);
}
function argValue(name: string): string | null {
  const i = process.argv.indexOf(name);
  return i === -1 ? null : (process.argv[i + 1] ?? null);
}
function env(name: string, optional = false): string {
  const v = process.env[name]?.trim() ?? "";
  if (!v && !optional) throw new Error(`Missing ${name}`);
  return v;
}
function hashNormalized(text: string): string {
  const normalized = text.replace(/\s+/g, " ").trim().toLowerCase();
  return createHash("sha256").update(normalized).digest("hex");
}

async function main() {
  const apply = argFlag("--apply");
  const entriesPath = argValue("--entries");
  if (!entriesPath) throw new Error("Need --entries <path>");
  const raw = JSON.parse(fs.readFileSync(path.resolve(entriesPath), "utf8"));
  const entries = (Array.isArray(raw) ? raw : raw.entries) as Entry[];
  if (!entries?.length) throw new Error("No entries");

  const url = env("NEXT_PUBLIC_SUPABASE_URL");
  const key =
    env("SUPABASE_SERVICE_ROLE_KEY", true) ||
    env("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await supabase
    .from("prompts")
    .select("id, slug");
  if (error) throw error;
  const bySlug = new Set((data ?? []).map((r) => r.slug as string));
  const byId = new Set((data ?? []).map((r) => r.id as string));

  const toCreate: Entry[] = [];
  const toSkip: { slug: string; reason: string }[] = [];
  for (const e of entries) {
    if (e.id && byId.has(e.id)) {
      toSkip.push({ slug: e.slug, reason: "id match" });
      continue;
    }
    if (bySlug.has(e.slug)) {
      toSkip.push({ slug: e.slug, reason: "slug match" });
      continue;
    }
    toCreate.push(e);
  }

  console.log(`Mode: ${apply ? "APPLY" : "DRY-RUN"} (slug/id only)`);
  console.log(`Entries: ${entries.length}`);
  console.log(`Would create: ${toCreate.length}`);
  console.log(`Would skip:   ${toSkip.length}`);
  for (const e of toCreate) console.log(`+ ${e.slug}`);
  for (const s of toSkip) console.log(`· ${s.slug} — ${s.reason}`);

  if (!apply) {
    console.log("Dry-run only. Re-run with --apply.");
    return;
  }

  let created = 0;
  for (const e of toCreate) {
    if (bySlug.has(e.slug)) {
      console.log(`Skip race: ${e.slug} — slug match`);
      continue;
    }
    const row = {
      title: e.title,
      slug: e.slug,
      category: e.category,
      prompt_text: e.promptText,
      media_url: e.mediaUrl || null,
      media_type: e.mediaType,
      preview_html: e.previewHtml || null,
      backdrop_color: e.backdropColor,
      normalized_hash: hashNormalized(e.promptText),
      is_premium: e.isPremium ?? false,
      price: e.price ?? 0,
    };
    const { error: insErr } = await supabase.from("prompts").insert(row);
    if (insErr) throw new Error(`${e.slug}: ${insErr.message}`);
    bySlug.add(e.slug);
    created += 1;
    console.log(`Inserted ${e.slug}`);
  }
  console.log(`Done. Created ${created}, skipped ${toSkip.length}.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
