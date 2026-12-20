import fs from "fs";
import path from "path";

// Usage: node scripts/persist-ms-page.mjs <out-name> <json-file-with-full-mcp-payload>
// Or: node scripts/persist-ms-page.mjs --assemble
const root = path.resolve("scripts/data");
const pagesDir = path.join(root, "_ms-pages");
fs.mkdirSync(pagesDir, { recursive: true });

function slim(row) {
  return {
    id: row.id,
    title: row.title,
    access: row.access,
    thumbnail_url: row.thumbnail_url,
  };
}

const mode = process.argv[2];
if (mode === "--assemble") {
  const freeById = new Map();
  const premiumById = new Map();
  for (const f of fs.readdirSync(pagesDir).filter((x) => x.endsWith(".json"))) {
    const rows = JSON.parse(fs.readFileSync(path.join(pagesDir, f), "utf8"));
    for (const row of rows) {
      if (!row?.id || !row?.thumbnail_url) continue;
      const item = slim(row);
      if (item.access === "premium") premiumById.set(item.id, item);
      else freeById.set(item.id, item);
    }
  }
  const free = [...freeById.values()];
  const premium = [...premiumById.values()];
  fs.writeFileSync(
    path.join(root, "ms-list-free.json"),
    `${JSON.stringify(free, null, 2)}\n`,
  );
  fs.writeFileSync(
    path.join(root, "ms-list-premium.json"),
    `${JSON.stringify(premium, null, 2)}\n`,
  );
  console.log(JSON.stringify({ free: free.length, premium: premium.length }));
  process.exit(0);
}

const outName = process.argv[2];
const src = process.argv[3];
if (!outName || !src) {
  console.error("Usage: node scripts/persist-ms-page.mjs <out-name> <src.json>");
  process.exit(1);
}
const payload = JSON.parse(fs.readFileSync(src, "utf8"));
const rows = (payload.results || payload).map(slim);
fs.writeFileSync(
  path.join(pagesDir, `${outName}.json`),
  `${JSON.stringify(rows)}\n`,
);
console.log(outName, rows.length);
