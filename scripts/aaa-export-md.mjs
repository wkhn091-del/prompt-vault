import fs from "fs";
import path from "path";

const base = "C:/Users/user/OneDrive/Desktop/שיעורי AAA";
const gbase = "G:/האחסון שלי/02 אקדמיה/שיעורי AAA";
const scrapedPath = path.join(base, "scraped.json");
let arr = JSON.parse(fs.readFileSync(scrapedPath, "utf8"));

const grok = [
  {
    n: "01",
    title: "מה זה Grok Bot התקנה ומנוי",
    url: "https://aaas.solutions/learn/course-080d5fc0/lesson-f59a6dd7",
    youtubeId: "6EIvHCukMUo",
    h1: "01 - שיעור 1 - מה זה Grok Bot, התקנה ומנוי",
  },
  {
    n: "02",
    title: "היכרות עם הממשק והבוט הראשי",
    url: "https://aaas.solutions/learn/course-080d5fc0/lesson-2a7953ac",
    youtubeId: "evlkn5E4Z58",
    h1: "02 - שיעור 2 - היכרות עם הממשק והבוט הראשי",
  },
  {
    n: "03",
    title: "תכנון צוות ובוט Metricool",
    url: "https://aaas.solutions/learn/course-080d5fc0/lesson-5fec5a34",
    youtubeId: "rznfWdpREQQ",
    h1: "03 - שיעור 3 - תכנון צוות הבוטים ובוט Metricool",
  },
  {
    n: "04",
    title: "בוט ManyChat והגדרות",
    url: "https://aaas.solutions/learn/course-080d5fc0/lesson-3aa33a0f",
    youtubeId: "i7ATCnm9Eyg",
    h1: "04 - שיעור 4 - בוט ManyChat וסיור בהגדרות",
  },
  {
    n: "05",
    title: "Take Over Connect Apps ו-MCP",
    url: "https://aaas.solutions/learn/course-080d5fc0/lesson-8f33419d",
    youtubeId: "28_2nD8ZeHg",
    h1: "05 - שיעור 5 - Take Over, Connect Apps ו-MCP",
  },
  {
    n: "06",
    title: "אוטומציה ManyChat ובוט מדריכים",
    url: "https://aaas.solutions/learn/course-080d5fc0/lesson-e4fd5691",
    youtubeId: "qgENizgOsYk",
    h1: "06 - שיעור 6 - האוטומציה של ManyChat ובוט המדריכים",
  },
  {
    n: "07",
    title: "בדיקה עם סרטון והמדריך המוכן",
    url: "https://aaas.solutions/learn/course-080d5fc0/lesson-35f84d27",
    youtubeId: "CSrkDmjUP2g",
    h1: "07 - שיעור 7 - בדיקה עם סרטון אמיתי והמדריך המוכן",
  },
];

for (const q of grok) {
  const row = {
    ...q,
    prefix: "גרוק",
    folder: "05-גרוק-בוט",
    body: q.h1,
    links: [],
  };
  const idx = arr.findIndex((x) => x.url === row.url);
  if (idx >= 0) arr[idx] = row;
  else arr.push(row);
}
fs.writeFileSync(scrapedPath, JSON.stringify(arr, null, 2));

const safe = (s) => String(s || "").replace(/[\\/:*?"<>|]/g, "").slice(0, 80);

function mdFor(lesson) {
  const yt = lesson.youtubeId
    ? `https://www.youtube.com/watch?v=${lesson.youtubeId}`
    : "";
  const links = (lesson.links || [])
    .map((l) => `- [${l.text || l.href}](${l.href})`)
    .join("\n");
  return [
    `# ${lesson.h1 || lesson.title}`,
    "",
    `**קורס:** ${lesson.prefix}`,
    `**קישור לשיעור:** ${lesson.url}`,
    yt ? `**יוטיוב:** ${yt}` : "",
    "",
    "---",
    "",
    lesson.body || "",
    "",
    links ? `## קישורים\n\n${links}` : "",
    "",
  ]
    .filter((x) => x !== "")
    .join("\n");
}

const byFolder = {};
for (const l of arr) {
  byFolder[l.folder] = byFolder[l.folder] || [];
  byFolder[l.folder].push(l);
  const dir = path.join(base, l.folder);
  fs.mkdirSync(dir, { recursive: true });
  const fname = `${l.prefix}-${l.n}-${safe(l.title || l.h1)}.md`;
  fs.writeFileSync(path.join(dir, fname), mdFor(l), "utf8");
  try {
    const gdir = path.join(gbase, l.folder);
    fs.mkdirSync(gdir, { recursive: true });
    fs.writeFileSync(path.join(gdir, fname), mdFor(l), "utf8");
  } catch (e) {
    console.warn("drivefs md", e.message);
  }
}

const index = [
  "# שיעורי AAA — ייצוא מלא",
  "",
  "מקור: https://aaas.solutions/home",
  "תאריך: 2026-11-24",
  "עבור: Avishi Rozen",
  "",
  "## כבר היה בדרייב (תיקיית «שיעורים לאתרים»)",
  "- אתרים (course-88c1879a) — 10 שיעורים + MP4",
  "- העתק הדבק (course-fd8aad97) — 8 שיעורים + MP4/MD",
  "",
  "## חדש בייצוא הזה",
  "",
];

for (const [folder, lessons] of Object.entries(byFolder)) {
  index.push(`### ${folder}`);
  for (const l of lessons.sort((a, b) => a.n.localeCompare(b.n))) {
    const yt = l.youtubeId
      ? ` — [YT](https://www.youtube.com/watch?v=${l.youtubeId})`
      : "";
    index.push(`- ${l.n}. ${l.h1 || l.title}${yt}`);
  }
  index.push("");
}
index.push("## נעול בפלוס (לא נמשך)");
index.push("- מתחילים / מה מוכרים / מראים מה יודעים");

fs.writeFileSync(path.join(base, "00-אינדקס.md"), index.join("\n"), "utf8");
try {
  fs.writeFileSync(path.join(gbase, "00-אינדקס.md"), index.join("\n"), "utf8");
} catch {}

const yts = arr
  .filter((l) => l.youtubeId)
  .map((l) => ({
    id: l.youtubeId,
    folder: l.folder,
    name: `${l.prefix}-${l.n}-${safe(l.title || l.h1)}`,
    outTemplate: path.join(
      base,
      l.folder,
      `${l.prefix}-${l.n}-${safe(l.title || l.h1)}.%(ext)s`,
    ),
  }));
fs.writeFileSync(
  path.join(base, "youtube-download.json"),
  JSON.stringify(yts, null, 2),
);
console.log("lessons", arr.length, "videos", yts.length);
console.log(yts.map((y) => y.id).join(" "));
