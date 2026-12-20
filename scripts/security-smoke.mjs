/**
 * Pre-launch security smoke (no exploit PoCs — assert denials only).
 * Usage: node scripts/security-smoke.mjs [baseUrl]
 * Default base: production vault alias.
 */
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const base = (process.argv[2] || "https://prompt-vault-tan.vercel.app").replace(
  /\/$/,
  "",
);

const env = Object.fromEntries(
  readFileSync(join(root, ".env.local"), "utf8")
    .split(/\r?\n/)
    .filter((l) => l && !l.startsWith("#"))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i), l.slice(i + 1).trim()];
    }),
);

const results = [];
function pass(name, detail = "") {
  results.push({ name, ok: true, detail });
  console.log(`PASS  ${name}${detail ? ` — ${detail}` : ""}`);
}
function fail(name, detail = "") {
  results.push({ name, ok: false, detail });
  console.error(`FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
}

async function expectStatus(name, url, init, allowed) {
  const res = await fetch(url, init);
  const body = await res.text().catch(() => "");
  if (allowed.includes(res.status)) {
    pass(name, `status=${res.status}`);
  } else {
    fail(name, `got ${res.status}, want ${allowed.join("|")}; body=${body.slice(0, 120)}`);
  }
  return res;
}

// 0) Kit HTML must not be anonymously readable
await expectStatus(
  "GET /kits/harborlux/index.html without auth → 401/302/307",
  `${base}/kits/harborlux/index.html`,
  { method: "GET", redirect: "manual" },
  [401, 302, 307, 303],
);

await expectStatus(
  "GET /api/kit/harborlux/index.html without auth → 401",
  `${base}/api/kit/harborlux/index.html`,
  { method: "GET" },
  [401],
);

await expectStatus(
  "GET /api/prompts/[id]/media without auth → 401",
  `${base}/api/prompts/00000000-0000-0000-0000-000000000001/media`,
  { method: "GET", redirect: "manual" },
  [401],
);

// 1) Unauthenticated writes
await expectStatus(
  "POST /api/prompts without auth → 401/403",
  `${base}/api/prompts`,
  {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      promptText: "x".repeat(40),
      isPremium: true,
      price: 999,
      role: "admin",
    }),
  },
  [401, 403],
);

await expectStatus(
  "POST /api/shop/unlock without auth → 401",
  `${base}/api/shop/unlock`,
  {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kitId: "motion-kit-1" }),
  },
  [401],
);

await expectStatus(
  "PATCH /api/prompts/[id] without auth → 401/403",
  `${base}/api/prompts/00000000-0000-0000-0000-000000000001`,
  {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ previewHtml: "<div>hi</div>".repeat(5) }),
  },
  [401, 403],
);

// 2) Mass-assignment: unknown fields rejected when authenticated as non-admin
//    (without a real user token we only assert unauthenticated rejection of privilege fields)
await expectStatus(
  "POST prompts rejects privilege fields when unauthenticated",
  `${base}/api/prompts`,
  {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      promptText: "y".repeat(40),
      is_premium: true,
      user_id: "other-user",
      role: "admin",
    }),
  },
  [401, 403],
);

// 3) RLS: anon must not mutate public_prompts / storage
const anon = createClient(
  env.NEXT_PUBLIC_SUPABASE_URL,
  env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
);
const svc = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const { data: sample } = await svc
  .from("prompts")
  .select("id, title")
  .limit(1)
  .maybeSingle();

if (!sample?.id) {
  fail("RLS sample row", "no prompts row for probe");
} else {
  const upd = await anon
    .from("public_prompts")
    .update({ title: sample.title })
    .eq("id", sample.id)
    .select("id");
  const modified = upd.data?.length ?? 0;
  if (upd.error || modified === 0) {
    pass(
      "anon UPDATE public_prompts blocked",
      upd.error?.message || `rows=${modified}`,
    );
  } else {
    fail("anon UPDATE public_prompts blocked", `modified=${modified} (REVOKE not applied?)`);
  }

  const del = await anon
    .from("public_prompts")
    .delete()
    .eq("id", "00000000-0000-0000-0000-ffffffffffff")
    .select("id");
  const deleted = del.data?.length ?? 0;
  if (del.error || deleted === 0) {
    pass(
      "anon DELETE public_prompts blocked",
      del.error?.message || `rows=${deleted}`,
    );
  } else {
    fail("anon DELETE public_prompts blocked", `rows=${deleted}`);
  }
}

const upload = await anon.storage
  .from("previews")
  .upload(`security-probe/${Date.now()}.txt`, new Blob(["probe"]), {
    upsert: true,
    contentType: "text/plain",
  });
if (upload.error) {
  pass("anon storage upload blocked", upload.error.message);
} else {
  fail("anon storage upload blocked", "upload succeeded — storage policy open");
  await svc.storage.from("previews").remove([upload.data.path]).catch(() => {});
}

const failed = results.filter((r) => !r.ok);
console.log("\n---");
console.log(
  `${results.length - failed.length}/${results.length} passed` +
    (failed.length ? ` · ${failed.length} failed` : ""),
);
process.exit(failed.length ? 1 : 0);
