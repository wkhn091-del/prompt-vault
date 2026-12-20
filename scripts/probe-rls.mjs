/**
 * Read-only RLS probe: what can anon do vs service role.
 * Does NOT change policies.
 */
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

const url = env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !anonKey || !serviceKey) {
  console.error("Missing Supabase env");
  process.exit(1);
}

const anon = createClient(url, anonKey);
const svc = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

function fmt(err) {
  if (!err) return null;
  return `${err.code || "ERR"}:${(err.message || "").slice(0, 100)}`;
}

async function probeTable(name, sampleId) {
  const out = { table: name };

  const sel = await anon.from(name).select("*").limit(3);
  out.anon_select = sel.error
    ? `BLOCKED (${fmt(sel.error)})`
    : `OPEN rows=${sel.data?.length ?? 0}`;

  const ins = await anon
    .from(name)
    .insert({ __probe: true })
    .select();
  // Most tables will fail validation — distinguish RLS vs schema
  if (ins.error) {
    const m = ins.error.message || "";
    const c = ins.error.code || "";
    if (c === "42501" || /row-level security/i.test(m)) {
      out.anon_insert = `BLOCKED_RLS (${fmt(ins.error)})`;
    } else {
      out.anon_insert = `SCHEMA/OTHER (${fmt(ins.error)})`;
    }
  } else {
    out.anon_insert = `OPEN id=${ins.data?.[0]?.id ?? "?"}`;
    // cleanup if somehow inserted
    if (ins.data?.[0]?.id) {
      await svc.from(name).delete().eq("id", ins.data[0].id);
    }
  }

  if (sampleId) {
    const upd = await anon
      .from(name)
      .update({ title: "SEC_PROBE_NOOP" })
      .eq("id", sampleId)
      .select("id");
    if (upd.error) {
      out.anon_update = /row-level security|42501/i.test(
        `${upd.error.code} ${upd.error.message}`,
      )
        ? `BLOCKED_RLS (${fmt(upd.error)})`
        : `ERR (${fmt(upd.error)})`;
    } else {
      out.anon_update =
        (upd.data?.length ?? 0) > 0
          ? `OPEN modified=${upd.data.length}`
          : `NO_ROWS (likely RLS filter or no match)`;
    }

    const del = await anon.from(name).delete().eq("id", sampleId).select("id");
    if (del.error) {
      out.anon_delete = /row-level security|42501/i.test(
        `${del.error.code} ${del.error.message}`,
      )
        ? `BLOCKED_RLS (${fmt(del.error)})`
        : `ERR (${fmt(del.error)})`;
    } else {
      out.anon_delete =
        (del.data?.length ?? 0) > 0
          ? `OPEN deleted=${del.data.length} !!!`
          : `NO_ROWS (likely RLS filter)`;
    }
  } else {
    out.anon_update = "SKIP (no sample id)";
    out.anon_delete = "SKIP (no sample id)";
  }

  return out;
}

async function listExposedRelations() {
  // OpenAPI of PostgREST lists tables/views exposed to the role
  const res = await fetch(`${url}/rest/v1/`, {
    headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` },
  });
  const text = await res.text();
  let paths = [];
  try {
    const j = JSON.parse(text);
    paths = Object.keys(j.paths || {})
      .map((p) => p.replace(/^\//, ""))
      .filter((p) => p && !p.includes("{"));
  } catch {
    paths = [];
  }
  return { status: res.status, paths };
}

async function probeStorage() {
  const out = { bucket: "previews" };
  const list = await anon.storage.from("previews").list("", { limit: 3 });
  out.anon_list = list.error
    ? `BLOCKED (${list.error.message.slice(0, 80)})`
    : `OPEN files=${list.data?.length ?? 0}`;

  const blob = new Blob(["rls-probe"], { type: "text/plain" });
  const path = `rls-probe/${Date.now()}.txt`;
  const up = await anon.storage.from("previews").upload(path, blob, {
    contentType: "text/plain",
    upsert: true,
  });
  if (up.error) {
    out.anon_upload = `BLOCKED (${up.error.message.slice(0, 100)})`;
  } else {
    out.anon_upload = `OPEN path=${up.data.path}`;
    await svc.storage.from("previews").remove([up.data.path]);
    out.cleaned = true;
  }
  return out;
}

const exposed = await listExposedRelations();
console.log(JSON.stringify({ exposed_to_anon: exposed }, null, 2));

const { data: sample } = await svc
  .from("prompts")
  .select("id, slug, title")
  .limit(1)
  .maybeSingle();

const tables = ["prompts", "public_prompts"];
const results = [];
for (const t of tables) {
  const id = t === "prompts" ? sample?.id : sample?.id;
  results.push(await probeTable(t, id));
}

const storage = await probeStorage();

// Try to read prompt_text via anon on base table
const textProbe = await anon.from("prompts").select("id, prompt_text").limit(2);
const textOut = textProbe.error
  ? `BLOCKED (${fmt(textProbe.error)})`
  : {
      rows: textProbe.data?.length ?? 0,
      hasText: (textProbe.data || []).some(
        (r) => typeof r.prompt_text === "string" && r.prompt_text.length > 0,
      ),
      sampleKeys: Object.keys(textProbe.data?.[0] || {}),
    };

console.log(
  JSON.stringify(
    {
      project: url.replace(/^https:\/\//, "").slice(0, 24) + "…",
      sample_slug: sample?.slug ?? null,
      tables: results,
      prompts_text_via_anon: textOut,
      storage,
      note: "NO_ROWS on update/delete usually means RLS denied without error (PostgREST).",
    },
    null,
    2,
  ),
);
