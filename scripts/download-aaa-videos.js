/**
 * Downloads AAA lesson videos from Mux HLS URLs collected in mux-urls.json
 * Usage: node scripts/download-aaa-videos.js
 */
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const dir = path.join(
  process.env.USERPROFILE || "",
  "OneDrive",
  "Desktop",
  "שיעורים לאתרים",
);
const urlsPath = path.join(dir, "mux-urls.json");

if (!fs.existsSync(urlsPath)) {
  console.error("Missing mux-urls.json — collect URLs first");
  process.exit(1);
}

const items = JSON.parse(fs.readFileSync(urlsPath, "utf8"));
fs.mkdirSync(dir, { recursive: true });

for (const item of items) {
  const out = path.join(dir, item.file);
  if (fs.existsSync(out) && fs.statSync(out).size > 100_000) {
    console.log("SKIP (exists):", item.file, fs.statSync(out).size);
    continue;
  }
  if (!item.m3u8) {
    console.log("SKIP (no url):", item.file);
    continue;
  }
  console.log("DOWNLOAD:", item.file);
  const r = spawnSync(
    "ffmpeg",
    [
      "-y",
      "-headers",
      "Referer: https://aaas.solutions/\r\nOrigin: https://aaas.solutions\r\n",
      "-i",
      item.m3u8,
      "-c",
      "copy",
      out,
    ],
    { encoding: "utf8", maxBuffer: 50 * 1024 * 1024 },
  );
  if (r.status !== 0) {
    console.error("FAILED:", item.file, r.stderr?.slice(-500));
  } else if (fs.existsSync(out)) {
    console.log("OK:", item.file, fs.statSync(out).size);
  }
}

console.log("Done.");
