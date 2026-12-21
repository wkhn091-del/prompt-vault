/**
 * Reads a ZIP in the browser (stored + deflate, via DecompressionStream) and
 * keeps only the text files the site picker wants. Nothing big leaves the device.
 */
import { wantPath, type RepoFile } from "./site-select";

async function inflate(data: Uint8Array): Promise<Uint8Array> {
  const ds = new DecompressionStream("deflate-raw");
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(ds);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function readRepoZip(file: File): Promise<RepoFile[]> {
  const buf = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(buf.buffer);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("not a zip file");
  const count = view.getUint16(eocd + 10, true);
  let off = view.getUint32(eocd + 16, true);
  const dec = new TextDecoder();
  const out: RepoFile[] = [];
  for (let n = 0; n < count; n++) {
    if (view.getUint32(off, true) !== 0x02014b50) break;
    const method = view.getUint16(off + 10, true);
    const compSize = view.getUint32(off + 20, true);
    const size = view.getUint32(off + 24, true);
    const nameLen = view.getUint16(off + 28, true);
    const extraLen = view.getUint16(off + 30, true);
    const commentLen = view.getUint16(off + 32, true);
    const localOff = view.getUint32(off + 42, true);
    const path = dec.decode(buf.subarray(off + 46, off + 46 + nameLen)).replace(/\\/g, "/");
    off += 46 + nameLen + extraLen + commentLen;
    const inner = path.includes("/") ? path.slice(path.indexOf("/") + 1) : path;
    if (path.endsWith("/") || size > 400_000 || !(wantPath(path) || wantPath(inner))) continue;
    const start = localOff + 30 + view.getUint16(localOff + 26, true) + view.getUint16(localOff + 28, true);
    const comp = buf.subarray(start, start + compSize);
    let data: Uint8Array;
    if (method === 0) data = comp;
    else if (method === 8) data = await inflate(comp);
    else continue;
    out.push({ path, content: dec.decode(data) });
  }
  return out;
}
