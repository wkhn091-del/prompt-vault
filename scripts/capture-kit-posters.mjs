/**
 * Capture first-screen posters for animation kits.
 * Usage: node scripts/capture-kit-posters.mjs
 * Expects static server on http://127.0.0.1:4177 serving ./public
 */
import { chromium } from "playwright";
import { mkdir, writeFile, readFile } from "fs/promises";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const kitsPath = join(ROOT, "src/data/animation-kits.json");
const BASE = process.env.KIT_POSTER_BASE || "http://127.0.0.1:4177";

const kits = JSON.parse(await readFile(kitsPath, "utf8"));
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
});

const updated = [];

for (const kit of kits) {
  if (!kit.htmlUrl) {
    updated.push(kit);
    continue;
  }
  const url = `${BASE}${kit.htmlUrl}`;
  const outRel = `/kits/${kit.slug}/poster.jpg`;
  const outAbs = join(ROOT, "public", "kits", kit.slug, "poster.jpg");
  await mkdir(dirname(outAbs), { recursive: true });

  console.log(`→ ${kit.number} ${kit.slug}`);
  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60_000 });
    // Let hero / WebGL paint the first screen only
    await page.waitForTimeout(kit.category?.includes("3D") ? 4500 : 1800);
    await page.screenshot({
      path: outAbs,
      type: "jpeg",
      quality: 82,
      fullPage: false,
    });
    updated.push({
      ...kit,
      posterUrl: outRel,
      posterOnly: true,
    });
    console.log(`  saved ${outRel}`);
  } catch (err) {
    console.error(`  FAIL ${kit.slug}:`, err.message);
    updated.push(kit);
  }
}

await browser.close();
await writeFile(kitsPath, JSON.stringify(updated, null, 2) + "\n");
console.log("Updated animation-kits.json");
