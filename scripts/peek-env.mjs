import fs from "fs";
const t = fs.readFileSync(".env.vercel.check", "utf8");
for (const k of [
  "ADMIN_EMAILS",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "NEXT_PUBLIC_SUPABASE_URL",
]) {
  const m = t.match(new RegExp(`^${k}=(.*)$`, "m"));
  const v = (m?.[1] || "").replace(/^"|"$/g, "");
  console.log(
    k,
    "len=" + v.length,
    "start=" + v.slice(0, 14),
    k === "ADMIN_EMAILS" ? `value=${v}` : "",
  );
}
