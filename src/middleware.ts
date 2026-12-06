import { NextResponse, type NextRequest } from "next/server";
import { isAiScraperRequest } from "@/lib/ai-scraper-guard";

const PUBLIC_PREFIXES = [
  "/login",
  "/auth",
  "/api/mcp",
  "/api/oauth",
  "/.well-known",
  "/robots.txt",
  "/manifest.webmanifest",
  "/sw.js",
];

function isPublicPath(pathname: string): boolean {
  if (pathname === "/logo-m.svg" || pathname === "/logo-m.png") return true;
  if (pathname === "/mcp-icon.png") return true;
  if (
    pathname === "/favicon-32.png" ||
    pathname === "/favicon.ico" ||
    pathname === "/icon.png" ||
    pathname === "/apple-icon.png"
  )
    return true;
  // /kits is NOT public — rewritten to /api/kit (auth + unlock).
  return PUBLIC_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
}

/**
 * Gate on cookie presence only — do NOT call supabase.auth.getSession() here.
 *
 * On iOS Safari, middleware getSession() + single-use refresh tokens races with
 * parallel RSC/data requests and clears the session → redirect /login → back →
 * full page reload every ~1s on Vault, Academy, Tools, everything.
 *
 * Token refresh stays on the browser client (autoRefreshToken).
 */
function hasSupabaseAuthCookie(request: NextRequest): boolean {
  const cookies = request.cookies.getAll();
  // Full token or chunked sb-*-auth-token.0 / .1 cookies from @supabase/ssr.
  return cookies.some((c) => {
    const n = c.name;
    if (!n.includes("auth-token")) return false;
    return Boolean(c.value && c.value.length > 5);
  });
}

export async function middleware(request: NextRequest) {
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

  // Legacy public kit URLs → gated API (cookie checked inside the route).
  if (pathname === "/kits" || pathname.startsWith("/kits/")) {
    if (!hasSupabaseAuthCookie(request)) {
      const login = new URL("/login", request.url);
      login.searchParams.set("next", pathname);
      return NextResponse.redirect(login);
    }
    const rest = pathname.replace(/^\/kits\/?/, "");
    if (!rest) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    const url = request.nextUrl.clone();
    url.pathname = `/api/kit/${rest}`;
    return NextResponse.rewrite(url);
  }

  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/")) {
    return NextResponse.next();
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || "";
  if (!url || !anon) {
    return NextResponse.next();
  }

  if (!hasSupabaseAuthCookie(request)) {
    const login = new URL("/login", request.url);
    login.searchParams.set("next", pathname);
    return NextResponse.redirect(login);
  }

  return NextResponse.next();
}

export const config = {
  // Include /kits and html assets so they cannot bypass the gate.
  matcher: [
    "/((?!_next/static|_next/image|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
    "/kits/:path*",
  ],
};
