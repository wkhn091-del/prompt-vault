/**
 * Server wallet: user_wallet table is source of truth for auth when present.
 * If the table is missing, unlocks still work via service-role Auth metadata
 * writes (never via client updateUser for spending — only this module writes).
 */
import type { User } from "@supabase/supabase-js";
import { createServiceClient } from "@/lib/supabase";

export type WalletState = {
  coins: number;
  unlockedKits: string[];
  /** award ledger keys stored as `award:…` entries inside unlocked_kits */
  awardKeys: string[];
  fromTable: boolean;
};

const AWARD_PREFIX = "award:";

function clampCoins(n: unknown): number {
  if (typeof n !== "number" || !Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(50_000, Math.floor(n)));
}

function splitKits(raw: unknown): { kits: string[]; awards: string[] } {
  if (!Array.isArray(raw)) return { kits: [], awards: [] };
  const kits: string[] = [];
  const awards: string[] = [];
  for (const x of raw) {
    if (typeof x !== "string" || !x) continue;
    if (x.startsWith(AWARD_PREFIX)) awards.push(x);
    else kits.push(x);
  }
  return {
    kits: [...new Set(kits)],
    awards: [...new Set(awards)],
  };
}

function kitsFromMeta(meta: Record<string, unknown>): string[] {
  return splitKits(meta.unlocked_kits).kits;
}

function metaCoins(meta: Record<string, unknown>): number {
  return clampCoins(meta.academy_coins);
}

function packUnlocked(kits: string[], awards: string[]): string[] {
  return [...new Set([...kits, ...awards])];
}

function isMissingTableError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  if (err.code === "PGRST205" || err.code === "42P01") return true;
  const m = (err.message || "").toLowerCase();
  return m.includes("user_wallet") && (m.includes("schema cache") || m.includes("does not exist"));
}

export function walletFromUserMeta(user: User): WalletState {
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const { kits, awards } = splitKits(meta.unlocked_kits);
  return {
    coins: metaCoins(meta),
    unlockedKits: kits,
    awardKeys: awards,
    fromTable: false,
  };
}

export function awardKeyForStage(courseId: string, stageId: string): string {
  return `${AWARD_PREFIX}stage:${courseId}:${stageId}`;
}

export function awardKeyForMedal(courseId: string, medalId: string): string {
  return `${AWARD_PREFIX}medal:${courseId}:${medalId}`;
}

async function mirrorMeta(
  user: User,
  coins: number,
  unlockedKits: string[],
): Promise<{ ok: boolean; error?: string }> {
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  try {
    const svc = createServiceClient();
    const { error } = await svc.auth.admin.updateUserById(user.id, {
      user_metadata: {
        ...meta,
        academy_coins: coins,
        unlocked_kits: unlockedKits,
      },
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : "meta mirror failed",
    };
  }
}

/** Read wallet table (authoritative). Seeds from metadata once if missing. */
export async function loadWallet(user: User): Promise<WalletState> {
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  try {
    const svc = createServiceClient();
    const { data, error } = await svc
      .from("user_wallet")
      .select("coins, unlocked_kits")
      .eq("user_id", user.id)
      .maybeSingle();

    if (isMissingTableError(error)) {
      return walletFromUserMeta(user);
    }

    if (!error && data) {
      const split = splitKits(
        (data as { unlocked_kits?: unknown }).unlocked_kits,
      );
      return {
        coins: clampCoins((data as { coins?: unknown }).coins),
        unlockedKits: split.kits,
        awardKeys: split.awards,
        fromTable: true,
      };
    }

    // No row yet — one-time seed from metadata (existing students).
    const seedKits = kitsFromMeta(meta);
    const seedCoins = metaCoins(meta);
    const seedAwards = splitKits(meta.unlocked_kits).awards;
    const packed = packUnlocked(seedKits, seedAwards);
    const { error: upsertErr } = await svc.from("user_wallet").upsert(
      {
        user_id: user.id,
        coins: seedCoins,
        unlocked_kits: packed,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );
    if (upsertErr) {
      return walletFromUserMeta(user);
    }
    return {
      coins: seedCoins,
      unlockedKits: seedKits,
      awardKeys: seedAwards,
      fromTable: true,
    };
  } catch {
    return walletFromUserMeta(user);
  }
}

/**
 * Persist unlocks/coins via service role.
 * Prefers user_wallet; if table absent, falls back to Auth admin metadata
 * so students can still unlock (table should be created ASAP).
 */
export async function persistWallet(
  user: User,
  next: { coins: number; unlockedKits: string[]; awardKeys?: string[] },
): Promise<{ ok: boolean; error?: string }> {
  const coins = clampCoins(next.coins);
  const unlockedKits = [
    ...new Set(
      next.unlockedKits.filter(
        (x) => typeof x === "string" && x && !x.startsWith(AWARD_PREFIX),
      ),
    ),
  ];
  const awardKeys = [
    ...new Set(
      (next.awardKeys ?? []).filter(
        (x) => typeof x === "string" && x.startsWith(AWARD_PREFIX),
      ),
    ),
  ];
  const packed = packUnlocked(unlockedKits, awardKeys);

  try {
    const svc = createServiceClient();
    const { error: tableErr } = await svc.from("user_wallet").upsert(
      {
        user_id: user.id,
        coins,
        unlocked_kits: packed,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );

    if (tableErr) {
      if (!isMissingTableError(tableErr)) {
        return { ok: false, error: tableErr.message };
      }
      // Table not migrated yet — server admin metadata path only.
      console.warn(
        "[user-wallet] user_wallet missing — persisting via Auth admin metadata",
      );
      return mirrorMeta(user, coins, unlockedKits);
    }

    const mirrored = await mirrorMeta(user, coins, unlockedKits);
    if (!mirrored.ok) {
      // Table write succeeded; meta mirror is best-effort for UI.
      console.warn("[user-wallet] meta mirror failed", mirrored.error);
    }
    return { ok: true };
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : "persist failed",
    };
  }
}

export function walletHasKit(state: WalletState, kitId: string): boolean {
  const key = kitId.trim().toLowerCase();
  return state.unlockedKits.some(
    (x) =>
      x === kitId ||
      x === key ||
      x === `live:${key}` ||
      x.toLowerCase() === key,
  );
}

export function walletHasAward(state: WalletState, awardKey: string): boolean {
  return state.awardKeys.includes(awardKey);
}
