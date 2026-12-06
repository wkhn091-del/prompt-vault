import { NextRequest, NextResponse } from "next/server";
import { createReadStream, existsSync, statSync } from "fs";
import { extname, normalize, resolve, sep } from "path";
import { Readable } from "stream";
import { auditLog } from "@/lib/audit-log";
import {
  getRequestUser,
  isKitTeaserPath,
  userHasLiveUnlockAsync,
} from "@/lib/kit-access";
import { clientIp, rateLimit } from "@/lib/rate-limit";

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
  ".zip": "application/zip",
  ".glb": "model/gltf-binary",
  ".gltf": "model/gltf+json",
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
  const ip = clientIp(req);
  const { slug, path: pathParts } = await ctx.params;
  const parts = pathParts?.length ? pathParts : ["index.html"];
  const rel = parts.join("/");

  const user = await getRequestUser(req);
  // Prefer per-user bucket so classroom NAT (shared IP) does not 429 students.
  const rlKey = user?.id ? `kit:u:${user.id}` : `kit:ip:${ip}`;
  const limited = rateLimit(rlKey, 900, 60_000);
  if (!limited.ok) {
    auditLog("rate_limited", { route: "kit", ip });
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  if (!user) {
    auditLog("kit.denied", { reason: "auth", slug, ip });
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  const teaser = isKitTeaserPath(rel);
  if (!teaser && !(await userHasLiveUnlockAsync(user, slug))) {
    auditLog("kit.denied", {
      reason: "locked",
      slug,
      email: user.email,
    });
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
      // Kits are framed by this app (Browse / live preview).
      // Full kit CSP (incl. wasm for Butterly GLB) comes from next.config headers.
      "X-Frame-Options": "SAMEORIGIN",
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
