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

const url = env.NEXT_PUBLIC_SUPABASE_URL.replace(/\/$/, "");
const key = env.SUPABASE_SERVICE_ROLE_KEY;
const sql = readFileSync(
  join(root, "supabase/migrations/20261125190000_harden_rls_storage.sql"),
  "utf8",
);

const paths = [
  "/pg/query",
  "/rest/v1/rpc/exec_sql",
  "/sql",
];

for (const path of paths) {
  try {
    const res = await fetch(url + path, {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query: sql }),
    });
    console.log(path, res.status, (await res.text()).slice(0, 200));
  } catch (e) {
    console.log(path, e.message);
  }
}
