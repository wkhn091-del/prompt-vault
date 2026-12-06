/**
 * Copy built AI-trio HTML decks into SiteForge public/academy/{id}
 * and generate thin course JSON (Claude pattern).
 *
 * Copies: course/assets, course/lessons, course/map/*.html, screens
 * Skips: backup, preview-deck, reference, theme-preview, _tmp*, build.py, .env, RETAKE, map PNGs
 */
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "fs";
import { join } from "path";

const SRC_ROOT = "C:/Users/user/Documents/ai-trio-course-screens";
const SITE = join(process.cwd(), "siteforge");
const PUBLIC = join(SITE, "public", "academy");
const CONTENT = join(SITE, "content", "courses");
const CLAUDE_DECK_JS = join(
  PUBLIC,
  "claude",
  "course",
  "assets",
  "deck.js",
);

/** @type {{ id: string, title: string, titleHe: string, mapBase: string, firstStage: string }[]} */
const COURSES = [
  {
    id: "chatgpt",
    title: "SiteForge — קורס ChatGPT",
    titleHe: "ChatGPT",
    mapBase: "map-chatgpt",
    firstStage: "GPT-001",
  },
  {
    id: "claude-code",
    title: "SiteForge — קורס Claude Code",
    titleHe: "Claude Code",
    mapBase: "map-claude-code",
    firstStage: "CC-001",
  },
  {
    id: "gemini",
    title: "SiteForge — קורס Gemini",
    titleHe: "Gemini",
    mapBase: "map-gemini",
    firstStage: "GEM-001",
  },
];

function copyDir(from, to) {
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true });
}

function writeIndexHtml(destCourse, meta) {
  const html = `<!doctype html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>מפת הדרך — קורס ${meta.titleHe}</title>
<style>
  html,body{margin:0;min-height:100%;background:#070605;color:#f5ede6;font-family:Heebo,Assistant,system-ui,sans-serif}
  .boot{display:grid;place-items:center;min-height:100vh;padding:24px;text-align:center}
  .boot p{margin:0;opacity:.7;font-size:14px}
  a{color:#ffb35c}
</style>
<script>
  // No iframes — SiteForge sends X-Frame-Options: DENY.
  (function () {
    var mobile = window.matchMedia("(max-width: 767px)").matches;
    var target = mobile ? "map/${meta.mapBase}-mobile.html" : "map/${meta.mapBase}.html";
    location.replace(target);
  })();
</script>
</head>
<body>
  <div class="boot">
    <p>פותחים את מפת הקורס… <a href="map/${meta.mapBase}.html">דסקטופ</a> · <a href="map/${meta.mapBase}-mobile.html">מובייל</a></p>
  </div>
</body>
</html>
`;
  writeFileSync(join(destCourse, "index.html"), html, "utf8");
}

function fixMapCurrent(mapPath, firstStage) {
  if (!existsSync(mapPath)) return;
  let html = readFileSync(mapPath, "utf8");
  // DEMO "אתה כאן" marker — always start at first lesson (JSON key in window.MAP)
  html = html.replace(
    /"current"\s*:\s*"[^"]+"/,
    `"current": "${firstStage}"`,
  );
  writeFileSync(mapPath, html, "utf8");
}

function extractMap(mapPath) {
  const html = readFileSync(mapPath, "utf8");
  const m = html.match(
    /window\.MAP\s*=\s*(\{[\s\S]*?\});\s*(?:const|let|var|function|\/\/|<\/script>)/,
  );
  if (!m) {
    // looser fallback
    const m2 = html.match(/window\.MAP\s*=\s*(\{[\s\S]*?\});/);
    if (!m2) throw new Error(`No window.MAP in ${mapPath}`);
    return Function(`"use strict"; return (${m2[1]})`)();
  }
  return Function(`"use strict"; return (${m[1]})`)();
}

function buildCourseJson(meta, mapData, lessonIds) {
  const stages = [];
  const modules = [];
  const medals = [];

  for (const mod of mapData.modules || []) {
    const stageIds = [];
    for (const s of mod.stages || []) {
      if (!lessonIds.has(s.id)) continue;
      stageIds.push(s.id);
      stages.push({
        id: s.id,
        slug: String(s.id).toLowerCase(),
        n: s.n,
        title: s.label || s.id,
        module: mod.id,
        bonus: false,
        goal: s.label || s.id,
        body_md: `שיעור HTML: פותחים את המצגת המלאה מתוך מפת הקורס.\n\n[פתח שיעור](/academy/${meta.id}/course/lessons/${s.id}.html)`,
        scripts: [],
      });
    }
    if (!stageIds.length) continue;
    const medalId = `medal-${mod.id}`;
    modules.push({
      id: mod.id,
      title: mod.title,
      intro_md: mod.title,
      stages: stageIds,
      lead: mod.title,
      medal: medalId,
      medal_stage: String(stageIds[stageIds.length - 1]),
    });
    medals.push({
      id: medalId,
      module: mod.id,
      emoji: "🏅",
      name: mod.title,
      icon: "star",
      tier: modules.length,
      earned_at: "",
    });
  }

  return {
    id: meta.id,
    title: meta.title,
    version: "v1.0",
    lang: "he",
    dir: "rtl",
    source: { deck: `/academy/${meta.id}/course/index.html` },
    final_exam: {
      id: `${meta.id}-final-exam`,
      file: `${meta.id}-exam.json`,
      after: stages[stages.length - 1]?.id || meta.firstStage,
      questions: 5,
      pass_percent: 80,
      certificate: false,
      title: "מבחן סיום (בקרוב)",
    },
    modules,
    medals,
    stages,
  };
}

function stubExam(meta) {
  return {
    course: meta.id,
    id: `${meta.id}-final-exam`,
    title: `מבחן סיום ${meta.titleHe} (טיוטה)`,
    pass_percent: 80,
    pass_min_correct: 4,
    question_count: 5,
    shuffle_questions: true,
    shuffle_options: true,
    retries: "unlimited",
    questions: [
      {
        id: "q1",
        module: "M1",
        q: `מה פותחים קודם בקורס ${meta.titleHe}?`,
        options: [
          "מבחן הסיום",
          "מפת הדרך ואז שיעור",
          "רק את ה־API",
          "מדליות בלי שיעורים",
        ],
        answer: 1,
      },
      {
        id: "q2",
        module: "M1",
        q: "איך עובדים עם הפרומפט בתרגילים?",
        options: [
          "רק בעל־פה",
          "מעתיקים מהשקף ומדביקים בכלי",
          "שולחים בוואטסאפ",
          "אין תרגילים",
        ],
        answer: 1,
      },
      {
        id: "q3",
        module: "M1",
        q: "למה חשוב לבדוק תשובות של AI?",
        options: [
          "כי הוא תמיד טועה",
          "כי הוא עלול לטעות גם כשהוא נשמע בטוח",
          "כי אסור להשתמש בו",
          "כי אין לו ממשק",
        ],
        answer: 1,
      },
      {
        id: "q4",
        module: "M1",
        q: "איפה רואים את כל השיעורים?",
        options: ["רק במייל", "במפת הדרך של הקורס", "רק ביוטיוב", "ב־Drive בלבד"],
        answer: 1,
      },
      {
        id: "q5",
        module: "M1",
        q: "מה עושים אחרי שיעור?",
        options: [
          "סוגרים את האתר",
          "מתרגלים לפי השקף ועוברים לשיעור הבא",
          "רק קוראים בלי לתרגל",
          "מדלגים ישר למבחן",
        ],
        answer: 1,
      },
    ],
  };
}

function importOne(meta) {
  const src = join(SRC_ROOT, meta.id);
  const srcCourse = join(src, "course-html");
  const srcScreens = join(src, "screens");
  if (!existsSync(join(srcCourse, "index.html"))) {
    throw new Error(`Missing course-html for ${meta.id}`);
  }
  if (!existsSync(srcScreens)) {
    throw new Error(`Missing screens for ${meta.id}`);
  }

  const destRoot = join(PUBLIC, meta.id);
  const destCourse = join(destRoot, "course");
  const destScreens = join(destRoot, "screens");

  // Never touch existing live courses (sites/agents/claude). Only create/replace these three.
  if (existsSync(destRoot)) {
    rmSync(destRoot, { recursive: true, force: true });
  }
  mkdirSync(destCourse, { recursive: true });

  copyDir(join(srcCourse, "assets"), join(destCourse, "assets"));
  copyDir(join(srcCourse, "lessons"), join(destCourse, "lessons"));
  mkdirSync(join(destCourse, "map"), { recursive: true });

  // HTML maps only (skip large unused PNGs)
  for (const f of readdirSync(join(srcCourse, "map"))) {
    if (!f.endsWith(".html")) continue;
    cpSync(join(srcCourse, "map", f), join(destCourse, "map", f));
  }

  fixMapCurrent(join(destCourse, "map", `${meta.mapBase}.html`), meta.firstStage);
  fixMapCurrent(
    join(destCourse, "map", `${meta.mapBase}-mobile.html`),
    meta.firstStage,
  );

  writeIndexHtml(destCourse, meta);

  // Prefer Claude's lazy-load deck.js for performance (same deck markup).
  if (existsSync(CLAUDE_DECK_JS)) {
    cpSync(CLAUDE_DECK_JS, join(destCourse, "assets", "deck.js"));
  }

  copyDir(srcScreens, destScreens);

  const lessonIds = new Set(
    readdirSync(join(destCourse, "lessons"))
      .filter((f) => f.endsWith(".html"))
      .map((f) => f.replace(/\.html$/, "")),
  );

  const mapData = extractMap(join(destCourse, "map", `${meta.mapBase}.html`));
  const course = buildCourseJson(meta, mapData, lessonIds);
  writeFileSync(
    join(CONTENT, `${meta.id}.json`),
    JSON.stringify(course, null, 1),
    "utf8",
  );
  writeFileSync(
    join(CONTENT, `${meta.id}-exam.json`),
    JSON.stringify(stubExam(meta), null, 1),
    "utf8",
  );
  writeFileSync(join(CONTENT, `${meta.id}-quizzes.json`), "{}", "utf8");
  writeFileSync(join(CONTENT, `${meta.id}-quiz-answers.json`), "{}", "utf8");

  const screenCount = readdirSync(destScreens).filter((f) =>
    /\.(png|jpg|webp)$/i.test(f),
  ).length;
  console.log(
    `OK ${meta.id}: lessons=${lessonIds.size} screens=${screenCount} stages=${course.stages.length} modules=${course.modules.length}`,
  );
}

for (const meta of COURSES) {
  importOne(meta);
}
console.log("Done.");
