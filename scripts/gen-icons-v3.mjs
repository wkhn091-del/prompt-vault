import sharp from "sharp";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dir = path.join(__dirname, "..", "public", "icons");

async function make(size, out) {
  const pad = Math.round(size * 0.18);
  const tile = size - pad * 2;
  const r = Math.round(tile * 0.22);
  const font = Math.round(tile * 0.58);
  const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" fill="#000000"/>
  <defs>
    <linearGradient id="g" x1="${pad}" y1="${pad}" x2="${pad + tile}" y2="${pad + tile}" gradientUnits="userSpaceOnUse">
      <stop stop-color="#7C3AED"/>
      <stop offset="0.55" stop-color="#6366F1"/>
      <stop offset="1" stop-color="#4F46E5"/>
    </linearGradient>
    <filter id="s" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="${Math.round(size * 0.02)}" stdDeviation="${Math.round(size * 0.03)}" flood-color="#6366F1" flood-opacity="0.35"/>
    </filter>
  </defs>
  <rect x="${pad}" y="${pad}" width="${tile}" height="${tile}" rx="${r}" fill="url(#g)" filter="url(#s)"/>
  <text x="${size / 2}" y="${size / 2 + font * 0.36}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="${font}" font-weight="700" fill="#FFFFFF">M</text>
</svg>`);
  await sharp(svg).png().toFile(out);
  console.log("wrote", out);
}

await make(192, path.join(dir, "icon-192-v3.png"));
await make(512, path.join(dir, "icon-512-v3.png"));
await make(180, path.join(dir, "apple-touch-icon-v3.png"));
