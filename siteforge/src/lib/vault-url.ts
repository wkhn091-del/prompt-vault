/** Prompt Vault (auth / animations hub). */
export const VAULT_URL =
  (typeof process !== "undefined" &&
    process.env.NEXT_PUBLIC_VAULT_URL?.replace(/\/$/, "")) ||
  "https://prompt-vault-tan.vercel.app";

/**
 * Resume path on Academy after Vault SSO (pathname + search only).
 */
export function academyReturnPath(returnTo?: string): string {
  const raw =
    returnTo ||
    (typeof window !== "undefined"
      ? `${window.location.pathname}${window.location.search}`
      : "/");
  try {
    if (/^https?:\/\//i.test(raw)) {
      const u = new URL(raw);
      const path = `${u.pathname}${u.search}` || "/";
      if (path.startsWith("/auth/") || path.startsWith("/login")) return "/";
      return path;
    }
  } catch {
    return "/";
  }
  if (!raw.startsWith("/") || raw.startsWith("//")) return "/";
  if (raw.startsWith("/auth/") || raw.startsWith("/login")) return "/";
  return raw;
}

/**
 * Send learner through Vault /go/academy SSO (not a bare login?next=academy URL).
 * Bare cross-origin next skips token handoff → SiteForge bounces back to login.
 */
export function vaultLoginUrl(returnTo?: string): string {
  const path = academyReturnPath(returnTo);
  if (path === "/") return `${VAULT_URL}/go/academy`;
  return `${VAULT_URL}/go/academy?next=${encodeURIComponent(path)}`;
}
