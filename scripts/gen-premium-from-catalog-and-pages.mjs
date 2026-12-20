import fs from "fs";
import path from "path";

const root = path.resolve("scripts/data");
const pagesDir = path.join(root, "_ms-pages");
const existing = JSON.parse(
  fs.readFileSync("src/data/backgrounds.json", "utf8"),
);

function slimFromExisting(row) {
  return {
    id: row.id,
    title: row.title,
    access: "premium",
    thumbnail_url: row.previewUrl || row.videoUrl,
  };
}

function slim(row) {
  return {
    id: row.id,
    title: row.title,
    access: row.access || "premium",
    thumbnail_url: row.thumbnail_url,
  };
}

const byId = new Map();

// Seed with existing premium catalog entries
for (const row of existing.filter((x) => x.premium)) {
  byId.set(row.id, slimFromExisting(row));
}

// Overlay / add from MCP page dumps
if (fs.existsSync(pagesDir)) {
  for (const f of fs
    .readdirSync(pagesDir)
    .filter((x) => x.startsWith("ms-premium-") && x.endsWith(".json"))) {
    const rows = JSON.parse(fs.readFileSync(path.join(pagesDir, f), "utf8"));
    for (const row of rows) {
      if (!row?.id || !row?.thumbnail_url) continue;
      byId.set(row.id, slim(row));
    }
  }
}

const premium = [...byId.values()];
fs.writeFileSync(
  path.join(root, "ms-list-premium.json"),
  `${JSON.stringify(premium, null, 2)}\n`,
);
console.log(JSON.stringify({ premium: premium.length }));
