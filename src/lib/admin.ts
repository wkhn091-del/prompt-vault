import "server-only";

/**
 * Server-only admin allow-list. Never import this from client components.
 * Prefer ADMIN_EMAILS env; never NEXT_PUBLIC_ADMIN_EMAILS.
 */
export function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const admins = adminEmails();
  if (admins.length === 0) return false;
  return admins.includes(email.trim().toLowerCase());
}

/** Prefer app_metadata.role when set by Auth hooks; fall back to ADMIN_EMAILS. */
export function userIsAdmin(user: {
  email?: string | null;
  app_metadata?: Record<string, unknown>;
} | null | undefined): boolean {
  if (!user) return false;
  const role = user.app_metadata?.role;
  if (role === "admin" || role === "academy_admin") return true;
  return isAdminEmail(user.email);
}
