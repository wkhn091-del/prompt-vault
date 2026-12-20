/**
 * Audit every Academy course step for a copyable body.
 *   node scripts/audit-academy-bodies.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const lib = fs.readFileSync(path.join(ROOT, "src/lib/sites-library.ts"), "utf8");
const bodies = JSON.parse(
  fs.readFileSync(path.join(ROOT, "src/data/sites-bodies.json"), "utf8"),
);

// Parse BODY_ALIASES from sites-bodies.ts
const bodiesTs = fs.readFileSync(path.join(ROOT, "src/lib/sites-bodies.ts"), "utf8");
const aliasBlock = bodiesTs.match(/BODY_ALIASES[^=]*=\s*\{([^}]+)\}/s);
const aliases = {};
if (aliasBlock) {
  for (const m of aliasBlock[1].matchAll(/"([^"]+)":\s*"([^"]+)"/g)) {
    aliases[m[1]] = m[2];
  }
}

function getBody(id) {
  const resolved = aliases[id] ?? id;
  return (bodies[id] || bodies[resolved] || "").trim();
}

// Extract courses: id, number, title, then steps with id/title/summary
const courses = [];
const courseRe =
  /\{\s*id:\s*"([^"]+)",\s*number:\s*"([^"]+)",\s*title:\s*"([^"]+)"/g;
let cm;
const courseStarts = [];
while ((cm = courseRe.exec(lib))) {
  courseStarts.push({
    id: cm[1],
    number: cm[2],
    title: cm[3],
    index: cm.index,
  });
}

for (let i = 0; i < courseStarts.length; i++) {
  const start = courseStarts[i].index;
  const end =
    i + 1 < courseStarts.length ? courseStarts[i + 1].index : lib.length;
  const chunk = lib.slice(start, end);
  const steps = [];
  const stepRe =
    /\{\s*id:\s*"([^"]+)",\s*title:\s*"([^"]+)",\s*summary:\s*"((?:\\.|[^"\\])*)"/g;
  let sm;
  while ((sm = stepRe.exec(chunk))) {
    steps.push({ id: sm[1], title: sm[2], summary: sm[3] });
  }
  courses.push({ ...courseStarts[i], steps });
}

const missing = [];
const weak = []; // body exists but very short / equals summary-ish
let ok = 0;

for (const c of courses) {
  for (const s of c.steps) {
    const body = getBody(s.id);
    if (!body) {
      missing.push({
        course: `${c.number} ${c.title}`,
        courseId: c.id,
        id: s.id,
        title: s.title,
        summaryLen: s.summary.length,
      });
    } else if (body.length < 120) {
      weak.push({
        course: `${c.number} ${c.title}`,
        id: s.id,
        title: s.title,
        bodyLen: body.length,
        head: body.slice(0, 80),
      });
      ok++;
    } else {
      ok++;
    }
  }
}

console.log(`Courses: ${courses.length}`);
console.log(`Steps OK (>=120 chars): ${ok - weak.length}`);
console.log(`Weak (<120): ${weak.length}`);
console.log(`MISSING body: ${missing.length}`);
console.log("\n=== MISSING ===");
for (const m of missing) {
  console.log(`[${m.course}] ${m.id} | ${m.title}`);
}
console.log("\n=== WEAK ===");
for (const w of weak) {
  console.log(`[${w.course}] ${w.id} (${w.bodyLen}) ${w.head}`);
}

fs.writeFileSync(
  path.join(ROOT, "academy-import", "body-audit.json"),
  JSON.stringify({ missing, weak, ok }, null, 2),
);
console.log("\nWrote academy-import/body-audit.json");
