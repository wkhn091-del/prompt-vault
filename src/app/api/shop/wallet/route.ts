import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { ACADEMY_URL } from "@/lib/academy-url";
import { auditLog } from "@/lib/audit-log";
import { clientIp, rateLimitAsync } from "@/lib/rate-limit";
import { noStoreHeaders } from "@/lib/request-guard";
import { hasSupabaseEnv } from "@/lib/supabase";
import { loadWallet } from "@/lib/user-wallet";

export const runtime = "nodejs";

function academyOrigins(): Set<string> {
  const set = new Set<string>([ACADEMY_URL.replace(/\/$/, "")]);
  const extra = process.env.ACADEMY_CORS_ORIGINS?.split(",") ?? [];
  for (const o of extra) {
    const t = o.trim().replace(/\/$/, "");
    if (t) set.add(t);
  }
  if (process.env.NODE_ENV !== "production") {
    set.add("http://localhost:3001");
    set.add("http://127.0.0.1:3001");
  }
  return set;
}

function corsHeaders(req: NextRequest): HeadersInit {
  const origin = req.headers.get("origin")?.replace(/\/$/, "") || "";
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
  if (origin && academyOrigins().has(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return headers;
}

function json(req: NextRequest, body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: { ...corsHeaders(req), ...noStoreHeaders() },
  });
}

async function getUser(req: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || "";
  if (!url || !anon) return null;

  const header = req.headers.get("authorization") || "";
  const token = header.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
  if (token) {
    const client = createClient(url, anon, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data } = await client.auth.getUser(token);
    if (data.user) return data.user;
  }

  const supabase = createServerClient(url, anon, {
    cookies: {
      getAll() {
        return req.cookies.getAll();
      },
      setAll() {},
    },
  });
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: corsHeaders(req) });
}

/** Authoritative coins + unlocks from user_wallet (service role). */
export async function GET(req: NextRequest) {
  const ip = clientIp(req);
  const limited = await rateLimitAsync(`shop-wallet:${ip}`, 60, 60_000);
  if (!limited.ok) {
    auditLog("rate_limited", { route: "shop.wallet", ip });
    return json(req, { error: "Too many requests." }, 429);
  }

  if (!hasSupabaseEnv()) {
    return json(req, { error: "Not configured." }, 503);
  }

  const user = await getUser(req);
  if (!user?.id) {
    return json(req, { error: "Sign in required." }, 401);
  }

  const wallet = await loadWallet(user);
  return json(req, {
    coins: wallet.coins,
    unlocked: wallet.unlockedKits,
  });
}
