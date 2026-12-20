/**
 * Capture card posters for Vault live kits.
 *   node scripts/capture-vault-posters.mjs
 */
import { chromium } from "playwright";
import { mkdir } from "fs/promises";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const BASE =
  process.env.KIT_POSTER_BASE || "https://prompt-vault-tan.vercel.app";

const kits = [
  { slug: "berrywell", waitMs: 4500 },
  { slug: "moo-moo", waitMs: 4500 },
  { slug: "helio-co", waitMs: 5500 },
  { slug: "frostgate", waitMs: 5000 },
];

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
});

for (const kit of kits) {
  const url = `${BASE}/kits/${kit.slug}/index.html`;
  const outAbs = join(ROOT, "scripts/data", `${kit.slug}-poster.jpg`);
  await mkdir(dirname(outAbs), { recursive: true });
  console.log(`→ ${kit.slug}`);
  try {
    await page.goto(url, { waitUntil: "networkidle", timeout: 120_000 });
    await page.waitForTimeout(kit.waitMs);
    // Force ready / visible states used by several kits
    await page.evaluate(() => {
      document.documentElement.classList.add("ready");
      document.body?.classList?.add("ready");
      document.querySelectorAll("[style*='opacity: 0']").forEach((el) => {
        el.style.opacity = "1";
        el.style.filter = "none";
        el.style.transform = "none";
      });
    });
    await page.waitForTimeout(400);
    await page.screenshot({
      path: outAbs,
      type: "jpeg",
      quality: 86,
      fullPage: false,
    });
    console.log(`  saved ${outAbs}`);
  } catch (err) {
    console.error(`  FAIL ${kit.slug}:`, err.message);
  }
}

await browser.close();
console.log("done");
