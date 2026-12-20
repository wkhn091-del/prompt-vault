import fs from "fs";

const path = process.argv[2] || "C:/Users/user/OneDrive/Desktop/שיעורי AAA/scraped.json";
const metaPath = process.argv[3];
const payloadPath = process.argv[4];

const meta = JSON.parse(fs.readFileSync(metaPath, "utf8"));
const payload = JSON.parse(fs.readFileSync(payloadPath, "utf8"));
const arr = JSON.parse(fs.readFileSync(path, "utf8"));

const ytFromLinks = (payload.ytLinks || [])
  .map((u) => {
    const m = String(u).match(/[?&]v=([\w-]{11})/) || String(u).match(/youtu\.be\/([\w-]{11})/);
    return m ? m[1] : null;
  })
  .find(Boolean);

const row = {
  ...meta,
  h1: payload.h1 || meta.title,
  youtubeId: payload.youtubeId || ytFromLinks || null,
  iframe: payload.iframe || null,
  body: payload.body || "",
  links: payload.links || [],
  url: payload.url || meta.url,
};

const idx = arr.findIndex((x) => x.url === row.url);
if (idx >= 0) arr[idx] = row;
else arr.push(row);

fs.writeFileSync(path, JSON.stringify(arr, null, 2), "utf8");
console.log(`saved ${arr.length} | ${row.prefix}-${row.n} yt=${row.youtubeId || "-"}`);
