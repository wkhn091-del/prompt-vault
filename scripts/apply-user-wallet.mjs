/**
 * Best-effort create of user_wallet (additive). Safe if table already exists.
 * Uses Supabase SQL via PostgREST is unavailable for DDL — prints SQL for
 * Dashboard → SQL Editor when Management API is not configured.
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
const key = env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Missing Supabase env");
  process.exit(1);
}

const svc = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const probe = await svc.from("user_wallet").select("user_id").limit(1);
if (!probe.error) {
  console.log("user_wallet already exists — OK");
  process.exit(0);
}

const code = probe.error.code || "";
const msg = probe.error.message || "";
console.log("user_wallet not ready:", code, msg.slice(0, 160));
console.log("");
console.log("App dual-writes soft-fail until this SQL is applied (Dashboard → SQL):");
console.log("---");
console.log(
  readFileSync(
    join(root, "supabase/migrations/20261202150000_user_wallet.sql"),
    "utf8",
  ),
);
console.log("---");
console.log(
  "Until then, unlocks continue via user_metadata only — students unaffected.",
);
process.exit(0);
