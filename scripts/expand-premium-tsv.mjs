import fs from "fs";
import path from "path";

const root = path.resolve("scripts/data");
const pagesDir = path.join(root, "_ms-pages");
const tsvPath = path.join(pagesDir, "premium-all.tsv");

const lines = fs
  .readFileSync(tsvPath, "utf8")
  .split(/\r?\n/)
  .map((l) => l.trim())
  .filter(Boolean);

const rows = lines.map((line) => {
  const [id, title, kind] = line.split("\t");
  const enc = encodeURIComponent(title).replace(/%20/g, "%20");
  const thumbnail_url =
    kind === "a"
      ? `https://pub-86dc5b5484314368ac5436a674b0d919.r2.dev/a/${title}.mp4`
      : `https://pub-86dc5b5484314368ac5436a674b0d919.r2.dev/avideo%20preview/${enc}.mp4`;
  return { id, title, access: "premium", thumbnail_url };
});

fs.writeFileSync(
  path.join(pagesDir, "ms-premium-tsv.json"),
  `${JSON.stringify(rows)}\n`,
);
console.log("expanded", rows.length);
