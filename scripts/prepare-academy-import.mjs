/**
 * Compare academy-import.json to site DB → new-only.json + already-on-site.csv
 *   node --env-file=.env.local scripts/prepare-academy-import.mjs
 *   (or: npx tsx --env-file=.env.local scripts/prepare-academy-import.mjs)
 */

import { createClient } from "@supabase/supabase-js";
import { readFileSync, writeFileSync, mkdirSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const IMPORT_DIR = resolve(ROOT, "academy-import");
const SOURCE = resolve(IMPORT_DIR, "academy-import.json");

const SITE_CATEGORIES = new Set([
  "Hero",
  "3D / WebGL",
  "Landing Page",
  "Ecommerce",
  "SaaS",
  "Portfolio",
  "Animations",
  "Creative",
  "AI",
  "AI Tools",
  "AI Images",
  "Video",
  "Marketing",
  "Automation",
  "Content",
  "Branding",
  "Agency",
  "Dashboard",
  "Travel",
  "Fashion",
  "Interactive",
  "Fintech",
  "Technology",
]);

function loadEnv() {
  const raw = readFileSync(resolve(ROOT, ".env.local"), "utf8");
  const env = {};
  for (const line of raw.split(/\n/)) {
    if (!line || line.startsWith("#") || !line.includes("=")) continue;
    const i = line.indexOf("=");
    env[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return env;
}

function normTitle(t) {
  return (t || "").trim().toLowerCase().replace(/\s+/g, " ");
}
function normText(t) {
  return (t || "").replace(/\s+/g, " ").trim().toLowerCase();
}
function opening(t, n = 120) {
  return normText(t).slice(0, n);
}
function similarTitle(a, b) {
  const x = normTitle(a);
  const y = normTitle(b);
  if (!x || !y) return false;
  if (x === y) return true;
  if (x.includes(y) || y.includes(x)) return true;
  const ax = new Set(x.split(" ").filter(Boolean));
  const ay = new Set(y.split(" ").filter(Boolean));
  let inter = 0;
  for (const t of ax) if (ay.has(t)) inter++;
  const shorter = Math.min(ax.size, ay.size);
  return shorter > 0 && inter / shorter >= 0.75;
}
function csvEsc(v) {
  return `"${String(v ?? "").replace(/"/g, '""')}"`;
}

async function main() {
  const env = loadEnv();
  const supabase = createClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.SUPABASE_SERVICE_ROLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );

  const file = JSON.parse(readFileSync(SOURCE, "utf8"));
  const entries = file.entries;
  if (!Array.isArray(entries) || !entries.length) {
    throw new Error("No entries in academy-import.json");
  }

  const { data, error } = await supabase
    .from("prompts")
    .select("id, title, slug, prompt_text, category");
  if (error) throw error;
  const existing = data ?? [];

  const byId = new Map(existing.map((r) => [r.id, r]));
  const bySlug = new Map(existing.map((r) => [r.slug, r]));
  const byTitle = new Map();
  for (const r of existing) {
    const k = normTitle(r.title);
    if (!byTitle.has(k)) byTitle.set(k, []);
    byTitle.get(k).push(r);
  }

  const news = [];
  const skips = [];

  for (const e of entries) {
    let reason = null;
    let match = null;

    if (e.id && byId.has(e.id)) {
      reason = "id match";
      match = byId.get(e.id);
    } else if (e.slug && bySlug.has(e.slug)) {
      reason = "slug match";
      match = bySlug.get(e.slug);
    } else {
      const exact = byTitle.get(normTitle(e.title));
      if (exact?.length) {
        reason = "title exact";
        match = exact[0];
      } else {
        for (const r of existing) {
          if (similarTitle(e.title, r.title)) {
            reason = "title near";
            match = r;
            break;
          }
        }
        if (!match) {
          const eOpen = opening(e.promptText);
          if (eOpen.length >= 40) {
            for (const r of existing) {
              const rOpen = opening(r.prompt_text);
              if (
                rOpen.length >= 40 &&
                (eOpen === rOpen ||
                  eOpen.startsWith(rOpen.slice(0, 80)) ||
                  rOpen.startsWith(eOpen.slice(0, 80)))
              ) {
                reason = "promptText opening similar";
                match = r;
                break;
              }
            }
          }
        }
      }
    }

    if (reason) {
      skips.push({
        id: e.id || "",
        slug: e.slug || "",
        title: e.title || "",
        category: e.category || "",
        reason,
        matchedId: match?.id || "",
        matchedSlug: match?.slug || "",
        matchedTitle: match?.title || "",
      });
    } else {
      news.push(e);
    }
  }

  mkdirSync(IMPORT_DIR, { recursive: true });
  writeFileSync(
    resolve(IMPORT_DIR, "new-only.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        source: "academy-import.json",
        count: news.length,
        entries: news,
      },
      null,
      2,
    ),
    "utf8",
  );

  const csv = [
    "id,slug,title,category,reason,matchedId,matchedSlug,matchedTitle",
    ...skips.map((r) =>
      [
        r.id,
        r.slug,
        r.title,
        r.category,
        r.reason,
        r.matchedId,
        r.matchedSlug,
        r.matchedTitle,
      ]
        .map(csvEsc)
        .join(","),
    ),
  ].join("\n");
  writeFileSync(resolve(IMPORT_DIR, "already-on-site.csv"), csv, "utf8");

  const cats = [...new Set(entries.map((e) => e.category).filter(Boolean))];
  const missing = cats.filter((c) => !SITE_CATEGORIES.has(c));
  const present = cats.filter((c) => SITE_CATEGORIES.has(c));
  const reasons = {};
  for (const s of skips) reasons[s.reason] = (reasons[s.reason] || 0) + 1;

  const report = {
    fileEntries: entries.length,
    dbPrompts: existing.length,
    newOnly: news.length,
    alreadyOnSite: skips.length,
    skipReasons: reasons,
    categoriesInFile: cats,
    categoriesPresentOnSite: present,
    categoriesMissingOnSite: missing,
  };
  writeFileSync(
    resolve(IMPORT_DIR, "compare-report.json"),
    JSON.stringify(report, null, 2),
    "utf8",
  );
  console.log(JSON.stringify(report, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
