/** Vault animation kit + live-site unlocks — paid with academy coins (or free for admin). */

import { isKnownKitId, priceForKitId } from "@/lib/kit-prices";
import {
  BG_COIN_PRICE,
  KIT_SHOP_EVENT,
  LIVE_SITE_COIN_PRICE,
} from "@/lib/kit-shop-constants";

export { BG_COIN_PRICE, KIT_SHOP_EVENT, LIVE_SITE_COIN_PRICE };

const UNLOCK_KEY = "pv-kit-unlocks-v1";
const COINS_KEY = "pv-kit-coins-v1";
/** Soft cap — blocks absurd localStorage / metadata inflation. */
const MAX_COINS = 50_000;

export function liveSiteKitId(slug: string): string {
  return `live:${slug.trim().toLowerCase()}`;
}

export function backgroundKitId(id: string): string {
  return `bg:${id.trim().toLowerCase()}`;
}

export function notifyKitShop() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(KIT_SHOP_EVENT));
}

function readUnlocks(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(UNLOCK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter(
          (x): x is string => typeof x === "string" && isKnownKitId(x),
        )
      : [];
  } catch {
    return [];
  }
}

function writeUnlocks(ids: string[]) {
  if (typeof window === "undefined") return;
  const clean = [...new Set(ids.filter(isKnownKitId))];
  localStorage.setItem(UNLOCK_KEY, JSON.stringify(clean));
  notifyKitShop();
}

export function getUnlockedKitIds(): Set<string> {
  return new Set(readUnlocks());
}

export function isKitUnlocked(kitId: string, isAdmin: boolean): boolean {
  if (isAdmin) return true;
  return getUnlockedKitIds().has(kitId);
}

export function getShopCoins(): number {
  if (typeof window === "undefined") return 0;
  try {
    const n = Number(localStorage.getItem(COINS_KEY));
    if (!Number.isFinite(n) || n <= 0) return 0;
    return Math.min(MAX_COINS, Math.floor(n));
  } catch {
    return 0;
  }
}

export function setShopCoins(n: number) {
  if (typeof window === "undefined") return;
  const v = Math.max(0, Math.min(MAX_COINS, Math.floor(n)));
  localStorage.setItem(COINS_KEY, String(v));
  notifyKitShop();
}

/**
 * @deprecated No-op. Client-writable Auth metadata is not trusted.
 * Use `syncShopFromServer` for coins + unlocks.
 */
export function hydrateShopFromMeta(
  _meta: Record<string, unknown> | null | undefined,
) {
  /* intentionally empty */
}

/**
 * Pull authoritative coins + unlocks from `/api/shop/wallet`.
 * Fixes desync where Auth already unlocked a kit but localStorage still shows Locked.
 */
export async function syncShopFromServer(): Promise<{
  ok: boolean;
  coins: number;
  unlocked: string[];
}> {
  if (typeof window === "undefined") {
    return { ok: false, coins: getShopCoins(), unlocked: readUnlocks() };
  }
  try {
    const { hasSupabaseEnv } = await import("@/lib/supabase");
    if (!hasSupabaseEnv()) {
      return { ok: false, coins: getShopCoins(), unlocked: readUnlocks() };
    }
    const { authFetch } = await import("@/lib/auth-fetch");
    const res = await authFetch("/api/shop/wallet");
    if (!res.ok) {
      return { ok: false, coins: getShopCoins(), unlocked: readUnlocks() };
    }
    const data = (await res.json()) as {
      coins?: unknown;
      unlocked?: unknown;
    };
    const coins =
      typeof data.coins === "number" && Number.isFinite(data.coins)
        ? Math.max(0, Math.min(MAX_COINS, Math.floor(data.coins)))
        : getShopCoins();
    const remote = Array.isArray(data.unlocked)
      ? data.unlocked.filter(
          (x): x is string => typeof x === "string" && isKnownKitId(x),
        )
      : [];
    setShopCoins(coins);
    writeUnlocks([...readUnlocks(), ...remote]);
    return { ok: true, coins: getShopCoins(), unlocked: readUnlocks() };
  } catch {
    return { ok: false, coins: getShopCoins(), unlocked: readUnlocks() };
  }
}

/**
 * Offline / guest unlock only — never trusts a client-supplied isAdmin flag.
 * When signed in, callers must use the server unlock API path in unlockKit.
 */
function unlockLocal(
  kitId: string,
): { ok: true; coinsLeft: number } | { ok: false; error: string } {
  if (!isKnownKitId(kitId)) {
    return { ok: false, error: "Unknown kit." };
  }
  if (getUnlockedKitIds().has(kitId)) {
    return { ok: true, coinsLeft: getShopCoins() };
  }
  const cost = priceForKitId(kitId) ?? 0;
  const coins = getShopCoins();
  if (coins < cost) {
    return {
      ok: false,
      error: `צריך ${cost} מטבעות (יש לך ${coins}). הרוויחו ב־Learn.`,
    };
  }
  setShopCoins(coins - cost);
  writeUnlocks([...readUnlocks(), kitId]);
  return { ok: true, coinsLeft: coins - cost };
}

/**
 * Unlock a kit. Price always from catalog (ignores UI-supplied price).
 * Signed-in users: server `/api/shop/unlock` only (admin check + coins on server).
 * Guests: local catalog-priced debit (no admin free path from the browser).
 */
export async function unlockKit(
  kitId: string,
  _ignoredPrice?: number,
): Promise<{ ok: true; coinsLeft: number } | { ok: false; error: string }> {
  if (!isKnownKitId(kitId)) {
    return { ok: false, error: "Unknown kit." };
  }

  if (typeof window !== "undefined") {
    const price = priceForKitId(kitId) ?? 0;
    if (price > 0 && !isKitUnlocked(kitId, false)) {
      const ok = window.confirm(
        `לפתוח את הקיט תמורת ${price} מטבעות?\nלא ניתן לבטל אחרי הרכישה.`,
      );
      if (!ok) return { ok: false, error: "בוטל." };
    }

    try {
      const { hasSupabaseEnv } = await import("@/lib/supabase");
      if (hasSupabaseEnv()) {
        const { authFetch } = await import("@/lib/auth-fetch");
        const res = await authFetch("/api/shop/unlock", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kitId }),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            coinsLeft?: number;
            unlocked?: string[];
          };
          if (typeof data.coinsLeft === "number") setShopCoins(data.coinsLeft);
          if (Array.isArray(data.unlocked)) writeUnlocks(data.unlocked);
          else {
            const ids = readUnlocks();
            if (!ids.includes(kitId)) writeUnlocks([...ids, kitId]);
          }
          return { ok: true, coinsLeft: getShopCoins() };
        }
        if (res.status === 401) {
          // Not signed in — guest local path only (no admin bypass).
          return unlockLocal(kitId);
        }
        if (res.status === 402) {
          const data = (await res.json().catch(() => null)) as {
            error?: string;
          } | null;
          return {
            ok: false,
            error: data?.error || "Not enough coins.",
          };
        }
        if (res.status === 403) {
          return { ok: false, error: "Not allowed." };
        }
        const data = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        return {
          ok: false,
          error: data?.error || "Unlock failed. Try again.",
        };
      }
    } catch {
      /* fall through to local */
    }
  }

  return unlockLocal(kitId);
}
