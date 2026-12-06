import { existsSync, readFileSync, readdirSync } from "fs";
import { join } from "path";

const root = "siteforge/public/academy";
const courses = [
  { id: "chatgpt", first: "GPT-001", map: "map-chatgpt" },
  { id: "claude-code", first: "CC-001", map: "map-claude-code" },
  { id: "gemini", first: "GEM-001", map: "map-gemini" },
];

let failed = 0;
for (const c of courses) {
  const mapPath = join(root, c.id, "course/map", `${c.map}.html`);
  const mobilePath = join(root, c.id, "course/map", `${c.map}-mobile.html`);
  const indexPath = join(root, c.id, "course/index.html");
  const lessonPath = join(root, c.id, "course/lessons", `${c.first}.html`);
  const assets = ["deck.js", "deck.css", "themes.css"].map((f) =>
    join(root, c.id, "course/assets", f),
  );

  for (const p of [mapPath, mobilePath, indexPath, lessonPath, ...assets]) {
    if (!existsSync(p)) {
      console.error("MISSING", p);
      failed++;
    }
  }

  const html = readFileSync(mapPath, "utf8");
  const cur = (html.match(/"current"\s*:\s*"([^"]+)/) || [])[1];
  if (cur !== c.first) {
    console.error(`${c.id} map current=${cur} expected ${c.first}`);
    failed++;
  }

  const lhtml = readFileSync(lessonPath, "utf8");
  const imgs = [...lhtml.matchAll(/\.\.\/\.\.\/screens\/([^"')]+)/g)].map(
    (m) => m[1],
  );
  const missing = imgs.filter(
    (f) => !existsSync(join(root, c.id, "screens", f)),
  );
  const screenCount = readdirSync(join(root, c.id, "screens")).filter((f) =>
    /\.(png|jpe?g|webp)$/i.test(f),
  ).length;

  console.log(
    `${c.id}: current=${cur} lessonImgs=${imgs.length} missing=${missing.length} screensDir=${screenCount}`,
  );
  if (missing.length) {
    console.error("  missing samples", missing.slice(0, 5));
    failed++;
  }
}

process.exit(failed ? 1 : 0);
