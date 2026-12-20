const fs = require("fs");
const path = require("path");

const dir = path.join(
  process.env.USERPROFILE || "",
  "OneDrive",
  "Desktop",
  "שיעורים לאתרים",
);
fs.mkdirSync(dir, { recursive: true });

const safe = (s) => s.replace(/[\\/:*?"<>|]/g, "").slice(0, 70);

const atarim = [
  {
    n: "01",
    title: "פרק ראשון — סביבת עבודה",
    dur: "5 דק'",
    url: "https://aaas.solutions/learn/course-88c1879a/lesson-0757fc8d",
    resources: [
      "https://cursor.com/",
      "https://www.blender.org/download/",
      "https://www.meshy.ai/",
    ],
  },
  {
    n: "02",
    title: "פרק שני — אתר פשוט + הוספת תמונות",
    dur: "23 דק'",
    url: "https://aaas.solutions/learn/course-88c1879a/lesson-d59b3d9f",
    resources: [],
  },
  {
    n: "03",
    title: "פרק שלישי — פרומפטים וסוגי מודלים",
    dur: "13 דק'",
    url: "https://aaas.solutions/learn/course-88c1879a/lesson-01729da3",
    resources: [],
  },
  {
    n: "04",
    title: "פרק רביעי — תיבת פרומפט לבניית אתר",
    dur: "5 דק'",
    url: "https://aaas.solutions/learn/course-88c1879a/lesson-ba4291dc",
    resources: [],
  },
  {
    n: "05",
    title: "פרק חמישי — מיקוד פרומפט + אפקטים",
    dur: "5 דק'",
    url: "https://aaas.solutions/learn/course-88c1879a/lesson-e406d927",
    resources: [],
  },
  {
    n: "06",
    title: "פרק שישי — פיתוח אתר אמיתי למכירה",
    dur: "9 דק'",
    url: "https://aaas.solutions/learn/course-88c1879a/lesson-77b60852",
    resources: [],
  },
  {
    n: "06b",
    title: "פרק שישי — חומרים נלווים",
    dur: "—",
    url: "https://aaas.solutions/learn/course-88c1879a/lesson-f70fdaba",
    resources: [],
  },
  {
    n: "07",
    title: "פרק 7 — לקוח ראשון (שיווק)",
    dur: "20 דק'",
    url: "https://aaas.solutions/learn/course-88c1879a/lesson-df998ef8",
    resources: [],
  },
  {
    n: "08",
    title: "פרק 8 — פניות קרות",
    dur: "13 דק'",
    url: "https://aaas.solutions/learn/course-88c1879a/lesson-56aabb9a",
    resources: [],
  },
  {
    n: "09",
    title: "פרק 9 — חיבור האתר לשרת",
    dur: "14 דק'",
    url: "https://aaas.solutions/learn/course-88c1879a/lesson-1bda17fd",
    resources: [
      "https://vercel.com/",
      "https://github.com/",
      "https://cursor.com/dashboard",
    ],
  },
];

const copy = [
  {
    n: "01",
    title: "הסבר על העתק הדבק",
    dur: "4 דק'",
    url: "https://aaas.solutions/learn/course-fd8aad97/lesson-c88f7c37",
  },
  {
    n: "02",
    title: "מספר אחד #01",
    dur: "—",
    url: "https://aaas.solutions/learn/course-fd8aad97/lesson-8c7f94fe",
  },
  {
    n: "03",
    title: "מספר שתיים #02",
    dur: "1 דק'",
    url: "https://aaas.solutions/learn/course-fd8aad97/lesson-085441b8",
  },
  {
    n: "04",
    title: "מספר שלוש #03",
    dur: "—",
    url: "https://aaas.solutions/learn/course-fd8aad97/lesson-46c76ff1",
  },
  {
    n: "05",
    title: "מספר ארבע #04",
    dur: "1 דק'",
    url: "https://aaas.solutions/learn/course-fd8aad97/lesson-52bd5a57",
  },
  {
    n: "06",
    title: "מספר חמש #05",
    dur: "1 דק'",
    url: "https://aaas.solutions/learn/course-fd8aad97/lesson-44661381",
  },
  {
    n: "07",
    title: "מספר #06",
    dur: "—",
    url: "https://aaas.solutions/learn/course-fd8aad97/lesson-22a91914",
  },
  {
    n: "08",
    title: "העתק הדבק #07 על ענן",
    dur: "—",
    url: "https://aaas.solutions/learn/course-fd8aad97/lesson-d6a83f71",
  },
];

for (const l of atarim) {
  const res = l.resources.length
    ? l.resources.map((r) => `- ${r}`).join("\n")
    : "- (אין קישורים חיצוניים בתוכן השיעור)";
  const body = `# ${l.title}

**קורס:** אתרים (AAA)
**משך:** ${l.dur}
**קישור לשיעור:** ${l.url}
**דף הקורס:** https://aaas.solutions/courses/course-88c1879a

## משאבים מהשיעור
${res}

## הערה
הסרטון זמין באתר AAA (Mux). לפתיחה מלאה — היכנס לקישור השיעור כשאתה מחובר.
`;
  fs.writeFileSync(
    path.join(dir, `אתרים-${l.n}-${safe(l.title)}.md`),
    body,
    "utf8",
  );
}

for (const l of copy) {
  const body = `# ${l.title}

**קורס:** העתק הדבק (לאתרים)
**משך:** ${l.dur}
**קישור לשיעור:** ${l.url}
**דף הקורס:** https://aaas.solutions/courses/course-fd8aad97

## תיאור
אפקטים ואלמנטים מוכנים לאתרים — מעתיקים, מדביקים, מטמיעים.

## הערה
הסרטון/החומרים המלאים באתר AAA דרך הקישור למעלה.
`;
  fs.writeFileSync(
    path.join(dir, `העתק-הדבק-${l.n}-${safe(l.title)}.md`),
    body,
    "utf8",
  );
}

const index = `# שיעורים לאתרים

מקור: https://aaas.solutions/courses
נשמר עבור Avishi · 2026-11-18

## קורס אתרים
https://aaas.solutions/courses/course-88c1879a · 10 שיעורים · ~1:47

${atarim.map((l, i) => `${i + 1}. [${l.title}](${l.url}) — ${l.dur}`).join("\n")}

## קורס העתק הדבק (לאתרים)
https://aaas.solutions/courses/course-fd8aad97 · 8 שיעורים

${copy.map((l, i) => `${i + 1}. [${l.title}](${l.url}) — ${l.dur}`).join("\n")}

## הערה
סרטונים ב-Mux עם לינק חתום — לא ניתן להוריד MP4 קבוע מהאתר.
הקבצים כאן הם אינדקס מלא + קישורים ישירים לכל שיעור + משאבים.
`;

fs.writeFileSync(path.join(dir, "00-אינדקס.md"), index, "utf8");
console.log("Wrote to", dir);
console.log(fs.readdirSync(dir).join("\n"));
