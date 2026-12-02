import { NextRequest, NextResponse } from "next/server";
import { createReadStream, existsSync, statSync } from "fs";
import { extname, join, normalize, resolve, sep } from "path";
import { Readable } from "stream";
import {
  getRequestUser,
  isKitTeaserPath,
  userHasLiveUnlock,
} from "@/lib/kit-access";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ slug: string; path?: string[] }> };

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".htm": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".map": "application/json",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
};

function safeJoinKits(slug: string, parts: string[]): string | null {
  const cleanSlug = slug.toLowerCase().replace(/[^a-z0-9_-]/g, "");
  if (!cleanSlug || cleanSlug !== slug.toLowerCase()) return null;

  const rel = parts.length ? parts.join("/") : "index.html";
  if (rel.includes("\0") || rel.split("/").some((p) => p === "..")) return null;

  const root = resolve(process.cwd(), "public", "kits", cleanSlug);
  const abs = normalize(resolve(root, rel));
  if (!abs.startsWith(root + sep) && abs !== root) return null;
  return abs;
}

async function serveKit(req: NextRequest, ctx: Ctx) {
  const { slug, path: pathParts } = await ctx.params;
  const parts = pathParts?.length ? pathParts : ["index.html"];
  const rel = parts.join("/");

  const user = await getRequestUser(req);
  if (!user) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  const teaser = isKitTeaserPath(rel);
  if (!teaser && !userHasLiveUnlock(user, slug)) {
    return NextResponse.json(
      { error: "Unlock this site with academy coins first." },
      { status: 402 },
    );
  }

  const abs = safeJoinKits(slug, parts);
  if (!abs || !existsSync(abs) || !statSync(abs).isFile()) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const ext = extname(abs).toLowerCase();
  const type = MIME[ext] || "application/octet-stream";
  const nodeStream = createReadStream(abs);
  const webStream = Readable.toWeb(nodeStream) as unknown as ReadableStream;

  return new NextResponse(webStream, {
    status: 200,
    headers: {
      "Content-Type": type,
      "Cache-Control": teaser
        ? "private, max-age=300"
        : "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function GET(req: NextRequest, ctx: Ctx) {
  return serveKit(req, ctx);
}

export async function HEAD(req: NextRequest, ctx: Ctx) {
  const res = await serveKit(req, ctx);
  return new NextResponse(null, { status: res.status, headers: res.headers });
}
