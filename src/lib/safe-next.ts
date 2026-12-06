import {
  ACADEMY_URL,
  academyBridgeHref,
  academyResumePath,
  isAcademyNext,
} from "./academy-url";

/**
 * Allow same-origin paths, or an absolute Academy URL for SSO handoff.
 */
export function safeNextPath(raw: string | null): string {
  if (!raw) return "/";
  if (raw.startsWith("/") && !raw.startsWith("//")) {
    if (raw.startsWith("/login") || raw.startsWith("/auth/")) return "/";
    return raw;
  }
  try {
    const u = new URL(raw);
    const academy = new URL(ACADEMY_URL);
    if (u.origin === academy.origin) return u.toString();
  } catch {
    /* ignore */
  }
  return "/";
}

export function isExternalNext(next: string): boolean {
  return /^https?:\/\//i.test(next);
}

/**
 * Where to send the browser after Vault sign-in.
 * Academy absolute URLs must go through /go/academy (SSO), not a bare
 * cross-origin jump — SiteForge cookies are a separate jar.
 */
export function postAuthDestination(next: string): string {
  if (isAcademyNext(next)) {
    return academyBridgeHref(academyResumePath(next));
  }
  if (isExternalNext(next)) {
    // Unknown external — refuse; stay on vault home.
    return "/";
  }
  return next.startsWith("/") ? next : "/";
}
