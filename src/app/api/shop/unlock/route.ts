import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auditLog } from "@/lib/audit-log";
import { priceForKitId, isKnownKitId } from "@/lib/kit-prices";
import { clientIp, rateLimitAsync } from "@/lib/rate-limit";
import { assertSameOriginOrAcademy, noStoreHeaders } from "@/lib/request-guard";
import { hasSupabaseEnv } from "@/lib/supabase";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { userIsAdmin } from "@/lib/admin";
import {
  loadWallet,
  persistWallet,
  walletHasKit,
} from "@/lib/user-wallet";

export const runtime = "nodejs";

const bodySchema = z
  .object({
    kitId: z.string().min(1).max(120),
  })
  .strict();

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

function reply(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: noStoreHeaders() });
}

export async function POST(req: NextRequest) {
  if (!assertSameOriginOrAcademy(req)) {
    return reply({ error: "Invalid origin." }, 403);
  }

  const ip = clientIp(req);
  const limited = await rateLimitAsync(`shop-unlock:${ip}`, 30, 60_000);
  if (!limited.ok) {
    auditLog("rate_limited", { route: "shop.unlock", ip });
    return reply({ error: "Too many requests." }, 429);
  }

  if (!hasSupabaseEnv()) {
    return reply({ error: "Not configured." }, 503);
  }

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return reply({ error: "Invalid JSON." }, 400);
  }
  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) {
    return reply({ error: "Invalid input." }, 400);
  }

  const kitId = parsed.data.kitId.trim();
  if (!isKnownKitId(kitId)) {
    return reply({ error: "Unknown kit." }, 400);
  }

  const user = await getUser(req);
  if (!user?.id) {
    return reply({ error: "Sign in required." }, 401);
  }

  const admin = userIsAdmin(user);
  const price = priceForKitId(kitId) ?? 0;
  const wallet = await loadWallet(user);
  const already = walletHasKit(wallet, kitId);

  if (already || admin) {
    const nextUnlocks =
      admin && !already
        ? [...new Set([...wallet.unlockedKits, kitId])]
        : wallet.unlockedKits;
    if (admin && !already) {
      const saved = await persistWallet(user, {
        coins: wallet.coins,
        unlockedKits: nextUnlocks,
      });
      if (!saved.ok) {
        console.error("[shop.unlock] admin persist", saved.error);
        return reply({ error: "Unlock failed." }, 500);
      }
    }
    auditLog("shop.unlock", {
      kitId,
      admin,
      already: true,
      walletTable: wallet.fromTable,
      email: user.email,
    });
    return reply({
      ok: true,
      coinsLeft: wallet.coins,
      unlocked: nextUnlocks,
    });
  }

  if (wallet.coins < price) {
    auditLog("shop.unlock_denied", {
      kitId,
      coins: wallet.coins,
      price,
      email: user.email,
    });
    return reply(
      { error: `Need ${price} coins (you have ${wallet.coins}).` },
      402,
    );
  }

  const coinsLeft = wallet.coins - price;
  const nextUnlocks = [...new Set([...wallet.unlockedKits, kitId])];

  const saved = await persistWallet(user, {
    coins: coinsLeft,
    unlockedKits: nextUnlocks,
  });
  if (!saved.ok) {
    console.error("[shop.unlock]", saved.error);
    return reply({ error: "Unlock failed." }, 500);
  }

  auditLog("shop.unlock", {
    kitId,
    price,
    coinsLeft,
    walletTable: wallet.fromTable,
    email: user.email,
  });

  return reply({
    ok: true,
    coinsLeft,
    unlocked: nextUnlocks,
  });
}
