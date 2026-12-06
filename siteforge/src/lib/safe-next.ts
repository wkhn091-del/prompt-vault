const VAULT_URL =
  process.env.NEXT_PUBLIC_VAULT_URL?.replace(/\/$/, "") ||
  "https://prompt-vault-tan.vercel.app";

/**
 * Allow same-origin paths, or absolute Vault URL for return handoff.
 * Absolute Academy URLs are also allowed (same site).
 */
export function safeNextPath(raw: string | null): string {
  if (!raw) return "/";
  if (raw.startsWith("/") && !raw.startsWith("//")) {
    if (raw.startsWith("/login") || raw.startsWith("/auth/")) return "/";
    return raw;
  }
  try {
    const u = new URL(raw);
    const vault = new URL(VAULT_URL);
    if (u.origin === vault.origin) return u.toString();
  } catch {
    /* ignore */
  }
  return "/";
}

export function isExternalNext(next: string): boolean {
  return /^https?:\/\//i.test(next);
}
