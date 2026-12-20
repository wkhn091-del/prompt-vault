import fs from "fs";

const cats = [
  "Dark",
  "Light",
  "Abstract",
  "Nature",
  "Space",
  "Illustrated",
  "Surreal",
  "People",
  "Characters",
  "Objects",
  "City",
];

const batch1 = JSON.parse(
  fs.readFileSync("scripts/data/ms-bgs-batch1.json", "utf8"),
);
const batch2 = JSON.parse(
  fs.readFileSync("scripts/data/ms-bgs-batch2.json", "utf8"),
);
const incoming = [...batch1, ...batch2];

const existing = JSON.parse(
  fs.readFileSync("src/data/backgrounds.json", "utf8"),
);
const byId = new Map(existing.map((x) => [x.id, x]));

let i = 0;
for (const row of incoming) {
  if (!row.id || !row.thumbnail_url) continue;
  const prev = byId.get(row.id);
  const cat = prev?.category ?? cats[i % cats.length];
  byId.set(row.id, {
    id: row.id,
    title: row.title || prev?.title || row.id.slice(0, 8),
    videoUrl: row.thumbnail_url,
    category: cat,
    featured: prev?.featured ?? i < 18,
    popular: prev?.popular ?? i % 3 === 0,
    premium: false,
    likes: prev?.likes ?? (i * 7) % 40,
  });
  i += 1;
}

const out = [...byId.values()];
fs.writeFileSync(
  "src/data/backgrounds.json",
  `${JSON.stringify(out, null, 2)}\n`,
);
console.log(JSON.stringify({ total: out.length, featured: out.filter((x) => x.featured).length }));
