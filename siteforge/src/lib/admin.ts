import "server-only";

/** Server-only admin allow-list. Never import from client components. */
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

export function userIsAdmin(user: {
  email?: string | null;
  app_metadata?: Record<string, unknown>;
} | null | undefined): boolean {
  if (!user) return false;
  const role = user.app_metadata?.role;
  if (role === "admin" || role === "academy_admin") return true;
  return isAdminEmail(user.email);
}
