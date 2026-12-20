/** node scripts/aaa-save-from-b64.js <outPath> <base64utf8> */
const fs = require("fs");
const path = process.argv[2];
const b64 = process.argv[3];
if (!path || !b64) {
  console.error("usage: aaa-save-from-b64.js <path> <b64>");
  process.exit(1);
}
fs.mkdirSync(require("path").dirname(path), { recursive: true });
fs.writeFileSync(path, Buffer.from(b64, "base64"));
console.log("wrote", path, fs.statSync(path).size);
