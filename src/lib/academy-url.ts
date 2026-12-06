/** SiteForge Academy (learning site) — override with NEXT_PUBLIC_ACADEMY_URL. */
export const ACADEMY_URL =
  (typeof process !== "undefined" &&
    process.env.NEXT_PUBLIC_ACADEMY_URL?.replace(/\/$/, "")) ||
  "https://siteforge-mu-five.vercel.app";

/**
 * Path (or absolute Academy URL) → relative path on Academy after SSO.
 * Rejects auth/login loops.
 */
export function academyResumePath(raw: string | null | undefined): string {
  if (!raw) return "/";
  try {
    if (/^https?:\/\//i.test(raw)) {
      const u = new URL(raw);
      const academy = new URL(ACADEMY_URL);
      if (u.origin !== academy.origin) return "/";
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
 * Always enter Academy via Vault SSO bridge — never jump cross-origin
 * without tokens (SiteForge has its own cookie jar).
 */
export function academyBridgeHref(resume?: string | null): string {
  const path = academyResumePath(resume);
  if (path === "/") return "/go/academy";
  return `/go/academy?next=${encodeURIComponent(path)}`;
}

/** True when next targets the Academy origin (absolute URL). */
export function isAcademyNext(next: string): boolean {
  try {
    if (!/^https?:\/\//i.test(next)) return false;
    return new URL(next).origin === new URL(ACADEMY_URL).origin;
  } catch {
    return false;
  }
}
