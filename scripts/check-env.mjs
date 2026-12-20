import fs from "fs";
const raw = fs.readFileSync(".env.local", "utf8");
const env = {};
for (const line of raw.split(/\r?\n/)) {
  const m = line.match(/^([^#=]+)=(.*)$/);
  if (m) env[m[1].trim()] = m[2].trim().replace(/^["']|["']$/g, "");
}
console.log(
  Object.fromEntries(
    Object.entries(env).map(([k, v]) => [k, { present: Boolean(v), len: v.length }]),
  ),
);
