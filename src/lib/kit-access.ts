import { createClient, type User } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { NextRequest } from "next/server";
import { userIsAdmin } from "@/lib/admin";
import { liveSiteKitId } from "@/lib/kit-shop";
import { loadWallet, walletHasKit } from "@/lib/user-wallet";

export async function getRequestUser(
  req: NextRequest,
): Promise<User | null> {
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

/**
 * Sync helper for admin-only fast path. Do NOT trust client-writable metadata kits.
 */
export function userHasLiveUnlock(
  user: User | null | undefined,
  _slug: string,
): boolean {
  if (!user) return false;
  return userIsAdmin(user);
}

/** Authoritative unlock check via user_wallet (service role). */
export async function userHasLiveUnlockAsync(
  user: User | null | undefined,
  slug: string,
): Promise<boolean> {
  if (!user) return false;
  if (userIsAdmin(user)) return true;
  try {
    const wallet = await loadWallet(user);
    const liveId = liveSiteKitId(slug);
    return (
      walletHasKit(wallet, liveId) ||
      walletHasKit(wallet, slug) ||
      walletHasKit(wallet, `live:${slug.trim().toLowerCase()}`)
    );
  } catch {
    return false;
  }
}

/** Poster / still teaser — signed-in only, no coin unlock required. */
export function isKitTeaserPath(relPath: string): boolean {
  const base = relPath.split("/").pop()?.toLowerCase() || "";
  return (
    base === "poster.jpg" ||
    base === "poster.jpeg" ||
    base === "poster.png" ||
    base === "poster.webp"
  );
}
