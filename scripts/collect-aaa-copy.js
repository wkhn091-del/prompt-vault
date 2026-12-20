/**
 * After browser downloads lesson .md files to Downloads,
 * move them into Desktop/שיעורים לאתרים and download any Loom IDs listed.
 */
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const dest = path.join(
  process.env.USERPROFILE || "",
  "OneDrive",
  "Desktop",
  "שיעורים לאתרים",
);
const downloads = path.join(process.env.USERPROFILE || "", "Downloads");

fs.mkdirSync(dest, { recursive: true });

for (const f of fs.readdirSync(downloads)) {
  if (!f.includes("העתק") && !f.includes("אתרים") && !f.endsWith(".md")) continue;
  if (!f.endsWith(".md")) continue;
  const from = path.join(downloads, f);
  const to = path.join(dest, f);
  try {
    fs.copyFileSync(from, to);
    console.log("moved", f);
  } catch (e) {
    console.log("skip", f, e.message);
  }
}

const loomList = path.join(dest, "loom-downloads.txt");
if (fs.existsSync(loomList)) {
  for (const line of fs.readFileSync(loomList, "utf8").split(/\r?\n/)) {
    const parts = line.trim().split("|");
    if (parts.length < 3) continue;
    const [, id, name] = parts;
    const outTpl = path.join(dest, `${name}.%(ext)s`);
    const existing = fs
      .readdirSync(dest)
      .find((x) => x.startsWith(name) && /\.(mp4|webm|mkv)$/i.test(x));
    if (existing) {
      console.log("skip loom exists", existing);
      continue;
    }
    console.log("yt-dlp loom", id);
    spawnSync(
      "yt-dlp",
      ["-o", outTpl, `https://www.loom.com/share/${id}`],
      { stdio: "inherit" },
    );
  }
}
