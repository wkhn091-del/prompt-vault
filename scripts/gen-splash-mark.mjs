import sharp from "sharp";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const iconsDir = path.join(__dirname, "..", "public", "icons");
const splashDir = path.join(__dirname, "..", "public", "splash");

/** Brand M as gradient letter on pure black — splash + desktop look premium, no pink flood. */
async function makeIcon(size, out) {
  const font = Math.round(size * 0.52);
  const glow = Math.round(size * 0.08);
  const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" fill="#000000"/>
  <defs>
    <linearGradient id="m" x1="${size * 0.22}" y1="${size * 0.2}" x2="${size * 0.78}" y2="${size * 0.82}" gradientUnits="userSpaceOnUse">
      <stop stop-color="#FF6BB5"/>
      <stop offset="0.45" stop-color="#C084FC"/>
      <stop offset="1" stop-color="#818CF8"/>
    </linearGradient>
    <filter id="g" x="-40%" y="-40%" width="180%" height="180%">
      <feGaussianBlur stdDeviation="${glow}" result="b"/>
      <feMerge>
        <feMergeNode in="b"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>
  </defs>
  <text x="${size / 2}" y="${size / 2 + font * 0.36}" text-anchor="middle"
    font-family="Segoe UI, Arial, sans-serif" font-size="${font}" font-weight="700"
    fill="url(#m)" filter="url(#g)">M</text>
</svg>`);
  await sharp(svg).png().toFile(out);
  console.log("wrote", out);
}

/** Full-bleed phone splash: black + centered mark only. */
async function makeSplash(w, h, name) {
  const mark = Math.round(Math.min(w, h) * 0.16);
  const font = Math.round(mark * 0.92);
  const cx = w / 2;
  const cy = h / 2;
  const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <rect width="${w}" height="${h}" fill="#000000"/>
  <defs>
    <radialGradient id="bloom" cx="50%" cy="48%" r="35%">
      <stop offset="0%" stop-color="#C084FC" stop-opacity="0.18"/>
      <stop offset="55%" stop-color="#6366F1" stop-opacity="0.05"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="m" x1="${cx - mark * 0.4}" y1="${cy - mark * 0.45}" x2="${cx + mark * 0.4}" y2="${cy + mark * 0.45}" gradientUnits="userSpaceOnUse">
      <stop stop-color="#FF6BB5"/>
      <stop offset="0.5" stop-color="#C084FC"/>
      <stop offset="1" stop-color="#818CF8"/>
    </linearGradient>
  </defs>
  <circle cx="${cx}" cy="${cy}" r="${Math.min(w, h) * 0.28}" fill="url(#bloom)"/>
  <text x="${cx}" y="${cy + font * 0.36}" text-anchor="middle"
    font-family="Segoe UI, Arial, sans-serif" font-size="${font}" font-weight="700"
    fill="url(#m)">M</text>
</svg>`);
  await sharp(svg).png().toFile(path.join(splashDir, name));
  console.log("wrote splash", name);
}

import fs from "fs";
fs.mkdirSync(splashDir, { recursive: true });

await makeIcon(192, path.join(iconsDir, "icon-192-v4.png"));
await makeIcon(512, path.join(iconsDir, "icon-512-v4.png"));
await makeIcon(180, path.join(iconsDir, "apple-touch-icon-v4.png"));

// Common iPhone splash sizes (portrait)
await makeSplash(1290, 2796, "iphone-14-pro-max.png");
await makeSplash(1179, 2556, "iphone-14-pro.png");
await makeSplash(1170, 2532, "iphone-12-13.png");
await makeSplash(1125, 2436, "iphone-x.png");
await makeSplash(1242, 2688, "iphone-xs-max.png");
await makeSplash(750, 1334, "iphone-8.png");
