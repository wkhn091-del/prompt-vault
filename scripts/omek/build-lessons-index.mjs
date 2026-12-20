#!/usr/bin/env node
/**
 * Omek OS — builds src/data/omek-lessons.json from SiteForge course JSON.
 * Read-only on siteforge/content; writes one small index (titles, modules, paths).
 * Run: node scripts/omek/build-lessons-index.mjs
 */
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const dir = path.join(root, "siteforge", "content", "courses");
const ids = ["sites", "agents", "claude", "chatgpt", "claude-code", "gemini"];

const clean = (s = "") =>
  String(s)
    .replace(/[#*_`>\[\]]/g, "")
    .replace(/\s+/g, " ")
    .trim();

const out = [];
for (const id of ids) {
  const file = path.join(dir, `${id}.json`);
  if (!fs.existsSync(file)) continue;
  const course = JSON.parse(fs.readFileSync(file, "utf8"));
  const stagesById = new Map(course.stages.map((s) => [s.id, s]));
  for (const mod of course.modules) {
    const stages = mod.stages.map((sid) => stagesById.get(sid)).filter(Boolean);
    const first = stages[0];
    out.push({
      id: `${id}-${mod.id}`.toLowerCase(),
      courseId: id,
      courseTitle: clean(course.title),
      moduleId: mod.id,
      title: clean(mod.title),
      lead: clean(mod.lead || mod.intro_md || "").slice(0, 220),
      stageTitles: stages.slice(0, 8).map((s) => clean(s.title)),
      stageCount: stages.length,
      academyPath: first ? `/academy/${id}/${first.slug}` : `/academy/${id}`,
    });
  }
}

const target = path.join(root, "src", "data", "omek-lessons.json");
fs.writeFileSync(target, JSON.stringify(out, null, 2) + "\n");
console.log(`wrote ${out.length} lessons → ${path.relative(root, target)}`);
