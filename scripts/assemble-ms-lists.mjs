import fs from "fs";
import path from "path";

const root = path.resolve("scripts/data");
const pagesDir = path.join(root, "_ms-pages");

function slim(row) {
  return {
    id: row.id,
    title: row.title,
    access: row.access,
    thumbnail_url: row.thumbnail_url,
  };
}

function loadAccess(access) {
  const files = fs
    .readdirSync(pagesDir)
    .filter((f) => f.startsWith(`ms-${access}-`) && f.endsWith(".json"))
    .sort();
  const byId = new Map();
  for (const f of files) {
    const rows = JSON.parse(fs.readFileSync(path.join(pagesDir, f), "utf8"));
    for (const row of rows) {
      if (!row?.id || !row?.thumbnail_url) continue;
      byId.set(row.id, slim(row));
    }
  }
  return [...byId.values()];
}

fs.mkdirSync(root, { recursive: true });
const free = loadAccess("free");
const premium = loadAccess("premium");
fs.writeFileSync(
  path.join(root, "ms-list-free.json"),
  `${JSON.stringify(free, null, 2)}\n`,
);
fs.writeFileSync(
  path.join(root, "ms-list-premium.json"),
  `${JSON.stringify(premium, null, 2)}\n`,
);
console.log(
  JSON.stringify({
    free: free.length,
    premium: premium.length,
    totalListed: free.length + premium.length,
  }),
);
