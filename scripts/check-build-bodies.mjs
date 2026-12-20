import bodies from "../src/data/sites-bodies.json" with { type: "json" };
import fs from "fs";

const src = fs.readFileSync("src/lib/sites-library.ts", "utf8");
const ids = [...src.matchAll(/id: "([^"]+)"/g)].map((m) => m[1]);
const missing = [];
for (const id of ids) {
  if (!/^(build-|format-)/.test(id)) continue;
  if (!bodies[id]) missing.push(id);
}
console.log("missing curriculum bodies:", missing.length);
for (const id of missing) console.log(" ", id);
