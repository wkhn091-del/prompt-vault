import { createClient, type User } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { NextRequest } from "next/server";
import { isAdminEmail } from "@/lib/admin";
import { liveSiteKitId } from "@/lib/kit-shop";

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

export function userHasLiveUnlock(
  user: User | null | undefined,
  slug: string,
): boolean {
  if (!user) return false;
  if (isAdminEmail(user.email)) return true;
  const kits = user.user_metadata?.unlocked_kits;
  if (!Array.isArray(kits)) return false;
  const liveId = liveSiteKitId(slug);
  const key = slug.trim().toLowerCase();
  return kits.some(
    (x) =>
      typeof x === "string" &&
      (x === liveId || x === key || x === `live:${key}`),
  );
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
