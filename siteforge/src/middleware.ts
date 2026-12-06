import { NextResponse, type NextRequest } from "next/server";
import { isAiScraperRequest } from "@/lib/ai-scraper-guard";
import { auditLog } from "@/lib/audit-log";
import { rateLimit } from "@/lib/rate-limit";

const VAULT_URL =
  process.env.NEXT_PUBLIC_VAULT_URL?.replace(/\/$/, "") ||
  "https://prompt-vault-tan.vercel.app";

const PUBLIC_PREFIXES = [
  "/auth/handoff",
  "/auth/callback",
  "/api/health",
  "/api/me",
  "/.well-known",
  "/robots.txt",
  "/sw.js",
  "/manifest.webmanifest",
  "/manifest.json",
];

function isPublicAsset(pathname: string): boolean {
  if (
    pathname === "/favicon.ico" ||
    pathname === "/icon.png" ||
    pathname === "/apple-icon.png"
  ) {
    return true;
  }
  if (
    pathname.startsWith("/icons/") ||
    pathname.startsWith("/medals/") ||
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/brand")
  ) {
    return true;
  }
  // HTML-deck CSS/JS must not bounce through SSO (auth still gates HTML lessons).
  if (
    /^\/academy\/(claude|chatgpt|claude-code|gemini)\/course\/assets\//.test(
      pathname,
    ) &&
    /\.(css|js|json)$/i.test(pathname)
  ) {
    return true;
  }
  return PUBLIC_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
}

/** Cookie presence only — same rule as Prompt Vault (no getSession in middleware). */
function hasSupabaseAuthCookie(request: NextRequest): boolean {
  return request.cookies.getAll().some((c) => {
    const n = c.name;
    if (!n.includes("auth-token")) return false;
    return c.value.length > 10;
  });
}

/**
 * Academy is never browsable logged-out.
 * Unauthenticated visitors are sent to Prompt Vault login, then SSO back.
 */
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // AI URL-fetch scrapers: hard deny (does not affect real browsers).
  if (isAiScraperRequest(request.headers.get("user-agent"))) {
    return new NextResponse("Forbidden", {
      status: 403,
      headers: {
        "X-Robots-Tag": "noai, noimageai, noindex, nofollow",
        "Cache-Control": "no-store",
      },
    });
  }

  // Only throttle auth bridge — schools share one NAT IP for page traffic.
  if (pathname.startsWith("/auth/")) {
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "unknown";
    const limited = rateLimit(`sf-auth:${ip}`, 60, 60_000);
    if (!limited.ok) {
      auditLog("rate_limited", { route: "middleware.auth", path: pathname, ip });
      return new NextResponse("Too many requests.", { status: 429 });
    }
    if (pathname.startsWith("/auth/handoff")) {
      auditLog("auth.handoff", { ip });
    }
  }

  if (isPublicAsset(pathname)) {
    return NextResponse.next();
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || "";
  // Always SSO via Vault /go/academy — never login?next=https://siteforge…
  // (that jumps back without tokens and looks like endless re-login).
  const resumePath = `${pathname}${request.nextUrl.search}` || "/";
  const vaultBridge =
    resumePath === "/" || resumePath.startsWith("/auth/")
      ? `${VAULT_URL}/go/academy`
      : `${VAULT_URL}/go/academy?next=${encodeURIComponent(resumePath)}`;

  if (!url || !anon) {
    return NextResponse.redirect(vaultBridge);
  }

  if (hasSupabaseAuthCookie(request)) {
    return NextResponse.next();
  }

  return NextResponse.redirect(vaultBridge);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|glb|gltf|mp4|webm)$).*)",
  ],
};
