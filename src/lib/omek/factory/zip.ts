import "server-only";
import { inflateRawSync } from "zlib";

export type ZipEntry = { path: string; data: Buffer };

const MAX_ENTRIES = 400;
const MAX_ENTRY_BYTES = 2 * 1024 * 1024;
const MAX_TOTAL_BYTES = 12 * 1024 * 1024;

/**
 * Minimal ZIP reader for .skill and .zip uploads (stored + deflate entries).
 * Reads the central directory, skips folders, refuses anything oversized,
 * encrypted or with an unsafe path. No dependency.
 */
export function readZip(buf: Buffer): ZipEntry[] {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("not a zip file");
  const count = buf.readUInt16LE(eocd + 10);
  let off = buf.readUInt32LE(eocd + 16);
  if (count > MAX_ENTRIES) throw new Error("too many files in the zip");

  const out: ZipEntry[] = [];
  let total = 0;
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(off) !== 0x02014b50) throw new Error("broken zip directory");
    const flags = buf.readUInt16LE(off + 8);
    const method = buf.readUInt16LE(off + 10);
    const compSize = buf.readUInt32LE(off + 20);
    const size = buf.readUInt32LE(off + 24);
    const nameLen = buf.readUInt16LE(off + 28);
    const extraLen = buf.readUInt16LE(off + 30);
    const commentLen = buf.readUInt16LE(off + 32);
    const localOff = buf.readUInt32LE(off + 42);
    const rawName = buf.subarray(off + 46, off + 46 + nameLen);
    const path = (flags & 0x800 ? rawName.toString("utf8") : rawName.toString("utf8")).replace(/\\/g, "/");
    off += 46 + nameLen + extraLen + commentLen;

    if (path.endsWith("/")) continue;
    if (flags & 0x1) throw new Error("encrypted zip is not supported");
    if (path.startsWith("/") || path.split("/").includes("..")) continue;
    if (/(^|\/)(__MACOSX|\.DS_Store)/.test(path)) continue;
    if (size > MAX_ENTRY_BYTES) continue;
    total += size;
    if (total > MAX_TOTAL_BYTES) throw new Error("zip is too large");

    const lNameLen = buf.readUInt16LE(localOff + 26);
    const lExtraLen = buf.readUInt16LE(localOff + 28);
    const start = localOff + 30 + lNameLen + lExtraLen;
    const comp = buf.subarray(start, start + compSize);
    let data: Buffer;
    if (method === 0) data = Buffer.from(comp);
    else if (method === 8) data = inflateRawSync(comp, { maxOutputLength: MAX_ENTRY_BYTES });
    else continue;
    out.push({ path, data });
  }
  return out;
}
