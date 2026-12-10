"use client";

import { useEffect, useState } from "react";
import { listCourseIds } from "../../lib/courses/load-client";
import { totalCoins, WALLET_EVENT } from "../../lib/courses/wallet";
import { createBrowserClient, hasSupabaseEnv } from "../../lib/supabase";
import { VAULT_URL } from "../../lib/vault-url";
import { useAuth } from "../auth/AuthProvider";
import { GoldCoin } from "./GoldCoin";

const MAX_COINS = 50_000;

function clampCoins(n: unknown): number {
  if (typeof n !== "number" || !Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(MAX_COINS, Math.floor(n)));
}

/**
 * Shared academy wallet badge.
 * Prefer Vault `/api/shop/wallet` (user_wallet table) — never trust client-written metadata.
 * Hidden completely for admins (and before auth is ready so it never flashes for admin).
 */
export function WalletBar() {
  const { ready, isAdmin } = useAuth();
  const [coins, setCoins] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function refresh() {
      const local = totalCoins(listCourseIds());
      let remote = 0;

      if (hasSupabaseEnv()) {
        try {
          const supabase = createBrowserClient();
          const { ensureFreshSession } = await import("../../lib/auth-keepalive");
          const session = await ensureFreshSession(supabase);
          const token = session?.access_token;
          if (token) {
            const res = await fetch(`${VAULT_URL}/api/shop/wallet`, {
              headers: { Authorization: `Bearer ${token}` },
            });
            if (res.ok) {
              const body = (await res.json()) as { coins?: unknown };
              remote = clampCoins(body.coins);
            }
          }
        } catch {
          /* keep local */
        }
      }

      if (!cancelled) setCoins(Math.max(local, remote));
    }

    const onRefresh = () => {
      void refresh();
    };
    void refresh();
    window.addEventListener(WALLET_EVENT, onRefresh);
    window.addEventListener("storage", onRefresh);
    window.addEventListener("focus", onRefresh);
    return () => {
      cancelled = true;
      window.removeEventListener(WALLET_EVENT, onRefresh);
      window.removeEventListener("storage", onRefresh);
      window.removeEventListener("focus", onRefresh);
    };
  }, []);

  if (!ready || isAdmin) return null;

  return (
    <span
      className="inline-flex min-h-[36px] items-center gap-2 rounded-full border border-[#c4a574]/40 bg-[linear-gradient(145deg,#2a1c10_0%,#120e0a_100%)] px-2.5 pe-3.5 text-[13px] font-bold text-[#ffe0a8] shadow-[inset_0_1px_0_rgba(255,224,168,0.18),0_4px_14px_rgba(0,0,0,0.35)]"
      title="מטבעות משותפים עם Prompt Vault"
    >
      <GoldCoin size={22} />
      <span className="font-mono tabular-nums tracking-wide [direction:ltr]">
        {coins}
      </span>
    </span>
  );
}
