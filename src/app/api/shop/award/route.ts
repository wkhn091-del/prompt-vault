import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ACADEMY_URL } from "@/lib/academy-url";
import { auditLog } from "@/lib/audit-log";
import { clientIp, rateLimitAsync } from "@/lib/rate-limit";
import { assertSameOriginOrAcademy, noStoreHeaders } from "@/lib/request-guard";
import { hasSupabaseEnv } from "@/lib/supabase";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import {
  awardKeyForMedal,
  awardKeyForStage,
  loadWallet,
  persistWallet,
  walletHasAward,
} from "@/lib/user-wallet";

export const runtime = "nodejs";

/** Must match SiteForge `COINS_PER_STAGE` / `COINS_MEDAL_BONUS` — server is truth. */
const STAGE_COINS = 15;
const MEDAL_COINS = 50;
const MAX_AWARDS_PER_USER = 2_000;

const bodySchema = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.literal("stage"),
      courseId: z.string().min(1).max(80),
      stageId: z.string().min(1).max(80),
    })
    .strict(),
  z
    .object({
      kind: z.literal("medal"),
      courseId: z.string().min(1).max(80),
      medalId: z.string().min(1).max(80),
    })
    .strict(),
]);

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
  const allowed = academyOrigins();
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
  if (origin && allowed.has(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return headers;
}

function json(
  req: NextRequest,
  body: unknown,
  status = 200,
): NextResponse {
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

export async function POST(req: NextRequest) {
  if (!assertSameOriginOrAcademy(req)) {
    return json(req, { error: "Invalid origin." }, 403);
  }

  const ip = clientIp(req);
  const limited = await rateLimitAsync(`shop-award:${ip}`, 60, 60_000);
  if (!limited.ok) {
    auditLog("rate_limited", { route: "shop.award", ip });
    return json(req, { error: "Too many requests." }, 429);
  }

  if (!hasSupabaseEnv()) {
    return json(req, { error: "Not configured." }, 503);
  }

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return json(req, { error: "Invalid JSON." }, 400);
  }
  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) {
    return json(req, { error: "Invalid input." }, 400);
  }

  const user = await getUser(req);
  if (!user?.id) {
    return json(req, { error: "Sign in required." }, 401);
  }

  const wallet = await loadWallet(user);
  if (wallet.awardKeys.length >= MAX_AWARDS_PER_USER) {
    auditLog("shop.award_denied", {
      reason: "award_cap",
      email: user.email,
    });
    return json(req, { error: "Award limit reached." }, 429);
  }

  const input = parsed.data;
  const awardKey =
    input.kind === "stage"
      ? awardKeyForStage(input.courseId, input.stageId)
      : awardKeyForMedal(input.courseId, input.medalId);
  const amount = input.kind === "stage" ? STAGE_COINS : MEDAL_COINS;

  if (walletHasAward(wallet, awardKey)) {
    return json(req, {
      ok: true,
      already: true,
      awarded: 0,
      coins: wallet.coins,
    });
  }

  const nextCoins = Math.min(50_000, wallet.coins + amount);
  const nextAwards = [...wallet.awardKeys, awardKey];
  const saved = await persistWallet(user, {
    coins: nextCoins,
    unlockedKits: wallet.unlockedKits,
    awardKeys: nextAwards,
  });
  if (!saved.ok) {
    console.error("[shop.award]", saved.error);
    return json(req, { error: "Award failed." }, 500);
  }

  auditLog("shop.award", {
    kind: input.kind,
    courseId: input.courseId,
    amount,
    coins: nextCoins,
    email: user.email,
  });

  return json(req, {
    ok: true,
    already: false,
    awarded: amount,
    coins: nextCoins,
  });
}
