import fs from "fs";
import path from "path";
import { spawn } from "child_process";

const base = "C:/Users/user/OneDrive/Desktop/שיעורי AAA";
const gbase = "G:/האחסון שלי/02 אקדמיה/שיעורי AAA";
const list = JSON.parse(
  fs.readFileSync(path.join(base, "youtube-download.json"), "utf8"),
);
const ytdlp = "C:/Users/user/AppData/Local/Programs/Python/Python312/Scripts/yt-dlp.exe";

function run(cmd, args) {
  return new Promise((resolve) => {
    const p = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (out += d));
    p.on("close", (code) => resolve({ code, out }));
  });
}

const results = [];
for (const item of list) {
  const dir = path.join(base, item.folder);
  fs.mkdirSync(dir, { recursive: true });
  const outTmpl = path.join(dir, `${item.name}.%(ext)s`);
  console.log("DL", item.name, item.id);
  const { code, out } = await run(ytdlp, [
    "-f",
    "bv*[ext=mp4]+ba[ext=m4a]/b[ext=mp4]/b",
    "--merge-output-format",
    "mp4",
    "-o",
    outTmpl,
    "--no-playlist",
    `https://www.youtube.com/watch?v=${item.id}`,
  ]);
  const mp4 = fs
    .readdirSync(dir)
    .filter((f) => f.startsWith(item.name) && f.endsWith(".mp4"))
    .map((f) => path.join(dir, f))[0];
  let copied = false;
  if (mp4 && code === 0) {
    try {
      const gdir = path.join(gbase, item.folder);
      fs.mkdirSync(gdir, { recursive: true });
      fs.copyFileSync(mp4, path.join(gdir, path.basename(mp4)));
      copied = true;
    } catch (e) {
      console.warn("copy drivefs fail", e.message);
    }
  }
  results.push({
    name: item.name,
    id: item.id,
    code,
    mp4: mp4 || null,
    copied,
    tail: out.slice(-400),
  });
  console.log(code === 0 ? "OK" : "FAIL", item.name, mp4 ? path.basename(mp4) : "-", "drivefs", copied);
}

fs.writeFileSync(
  path.join(base, "download-results.json"),
  JSON.stringify(results, null, 2),
);
console.log(
  "done",
  results.filter((r) => r.code === 0).length,
  "/",
  results.length,
);
