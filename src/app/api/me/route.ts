import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { userIsAdmin } from "@/lib/admin";
import { noStoreHeaders } from "@/lib/request-guard";
import { hasSupabaseEnv } from "@/lib/supabase";

export const runtime = "nodejs";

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

/** Non-sensitive session flags for UI. Admin check is server-only. */
export async function GET(req: NextRequest) {
  if (!hasSupabaseEnv()) {
    return NextResponse.json(
      { error: "Not configured." },
      { status: 503, headers: noStoreHeaders() },
    );
  }

  const user = await getUser(req);
  if (!user) {
    return NextResponse.json(
      { email: null, isAdmin: false },
      { status: 200, headers: noStoreHeaders() },
    );
  }

  return NextResponse.json(
    {
      email: user.email ?? null,
      isAdmin: userIsAdmin(user),
    },
    { headers: noStoreHeaders() },
  );
}
