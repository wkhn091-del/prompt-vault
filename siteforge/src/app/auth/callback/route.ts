import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { auditLog } from "@/lib/audit-log";
import { clientIp } from "@/lib/rate-limit";
import { isExternalNext, safeNextPath } from "@/lib/safe-next";
import { longLivedAuthCookieOptions } from "@/lib/supabase";

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = safeNextPath(url.searchParams.get("next"));
  const oauthError =
    url.searchParams.get("error_description") || url.searchParams.get("error");
  const origin = url.origin;
  const ip = clientIp(request);

  if (oauthError) {
    auditLog("auth.login_fail", { reason: "oauth_error", ip });
    return NextResponse.redirect(
      new URL(`/?auth_error=${encodeURIComponent(oauthError)}`, origin),
    );
  }

  if (!code) {
    auditLog("auth.login_fail", { reason: "missing_code", ip });
    return NextResponse.redirect(
      new URL("/?auth_error=missing_code", origin),
    );
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || "";
  if (!supabaseUrl || !anon) {
    return NextResponse.redirect(
      new URL("/?auth_error=supabase_not_configured", origin),
    );
  }

  const cookieStore = await cookies();
  const supabase = createServerClient(supabaseUrl, anon, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          cookieStore.set(
            name,
            value,
            longLivedAuthCookieOptions(options as Record<string, unknown>),
          );
        });
      },
    },
  });

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    auditLog("auth.login_fail", {
      reason: "exchange",
      ip,
      detail: error.message.slice(0, 80),
    });
    return NextResponse.redirect(
      new URL("/?auth_error=signin_failed", origin),
    );
  }

  auditLog("auth.login_ok", { ip });
  if (isExternalNext(next)) {
    return NextResponse.redirect(next);
  }
  return NextResponse.redirect(
    new URL(next.startsWith("/") ? next : "/", origin),
  );
}
