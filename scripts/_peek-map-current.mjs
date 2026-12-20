import { readFileSync, writeFileSync } from "fs";

const files = [
  ["chatgpt", "map-chatgpt", "GPT-001"],
  ["claude-code", "map-claude-code", "CC-001"],
  ["gemini", "map-gemini", "GEM-001"],
];

for (const [id, base, first] of files) {
  for (const kind of ["", "-mobile"]) {
    const p = `siteforge/public/academy/${id}/course/map/${base}${kind}.html`;
    let html = readFileSync(p, "utf8");
    const before = html.match(/"current"\s*:\s*"([^"]+)"/)?.[1];
    html = html.replace(/"current"\s*:\s*"[^"]+"/, `"current": "${first}"`);
    const after = html.match(/"current"\s*:\s*"([^"]+)"/)?.[1];
    writeFileSync(p, html, "utf8");
    console.log(`${base}${kind}: ${before} -> ${after}`);
  }
}
