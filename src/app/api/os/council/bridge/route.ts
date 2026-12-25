import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const runtime = "nodejs";
export const dynamic = "force-static";

/** The local bridge as one file, for people running the war room without this repo. */
export async function GET() {
  const source = await readFile(join(process.cwd(), "bridge", "server.mjs"), "utf8");
  return new Response(source, {
    headers: {
      "content-type": "text/javascript; charset=utf-8",
      "content-disposition": 'attachment; filename="omek-bridge.mjs"',
      "cache-control": "public, max-age=300",
      "x-content-type-options": "nosniff",
    },
  });
}
