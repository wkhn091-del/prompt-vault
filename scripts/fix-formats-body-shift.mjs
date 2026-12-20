/**
 * Fix shifted "פורמטים" script bodies in sites-bodies.json:
 *   skrypt-1-2 held Script 1, skrypt-1-3 held 1.2, … skrypt-6 held Script 5.
 * Shift content back onto the correct keys so "העתק פורמט" pastes the right script.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FILE = path.join(ROOT, "src", "data", "sites-bodies.json");

const CHAIN = [
  "m79-pvrmtym-skrypt-1-bnyyh-azvr-ayshy-vaymvt",
  "m79-pvrmtym-skrypt-1-2-hhyrv",
  "m79-pvrmtym-skrypt-1-3-almntym",
  "m79-pvrmtym-skrypt-1-4",
  "m79-pvrmtym-skrypt-2-mnva-hmrvt-bytzvaym-vsymvltzyyt-lkvch",
  "m79-pvrmtym-skrypt-3-chvmt-abtchh-vhshkh-ltzybvr",
  "m79-pvrmtym-skrypt-4-msyrh-llkvch-vhknh-lmkyrvt",
  "m79-pvrmtym-skrypt-5-bykvrt-svpyt-mkyph",
  "m79-pvrmtym-skrypt-6-la-chvbh-synvn-akzry",
];

const EXPECT = [
  /^#?\s*סקריפט 1\b/,
  /^#?\s*סקריפט 1\.2\b/,
  /^#?\s*סקריפט 1\.3\b/,
  /^#?\s*סקריפט 1\.4\b/,
  /^#?\s*סקריפט 2\b/,
  /^#?\s*סקריפט 3\b/,
  /^#?\s*סקריפט 4\b/,
  /^#?\s*סקריפט 5\b/,
  /^#?\s*סקריפט 6\b/,
];

const bodies = JSON.parse(fs.readFileSync(FILE, "utf8"));

// Snapshot current chain (shifted): index i holds script i+1 content for i>=1;
// index 0 is wrong; index 1..8 hold scripts 1..5 and nothing for 6.
const snap = CHAIN.map((id) => bodies[id] || "");

// After fix: key[i] gets content that currently lives at key[i+1] for i=0..7
const fixed = [...snap];
for (let i = 0; i < CHAIN.length - 1; i++) {
  fixed[i] = snap[i + 1];
}
// Script 6 body was never stored under this chain (excluded empty). Keep a clear stub.
fixed[8] =
  "# סקריפט 6 (לא חובה) — סינון אכזרי\n\n" +
  "הטקסט המלא של סקריפט 6 חסר בארכיון הייבוא (רשומה excluded בלי promptText).\n" +
  "השלם ידנית מ-Drive ואז עדכן את sites-bodies.json תחת המפתח:\n" +
  "m79-pvrmtym-skrypt-6-la-chvbh-synvn-akzry\n";

for (let i = 0; i < CHAIN.length; i++) {
  bodies[CHAIN[i]] = fixed[i];
}

// Also mirror onto curriculum build-* ids so copy works without alias alone
const BUILD = [
  "build-1",
  "build-1-2",
  "build-1-3",
  "build-1-4",
  "build-2",
  "build-3",
  "build-4",
  "build-5",
  "build-6",
];
for (let i = 0; i < BUILD.length; i++) {
  bodies[BUILD[i]] = fixed[i];
}

fs.writeFileSync(FILE, JSON.stringify(bodies, null, 2) + "\n", "utf8");

console.log("Wrote", FILE);
for (let i = 0; i < CHAIN.length; i++) {
  const head = (fixed[i] || "").replace(/\s+/g, " ").trim().slice(0, 70);
  const ok = EXPECT[i].test(fixed[i].replace(/^\uFEFF/, "").trim());
  console.log(`${ok ? "OK" : "??"} ${CHAIN[i]} → ${head}`);
}
