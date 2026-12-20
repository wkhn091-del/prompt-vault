/** Best-effort security audit trail (server logs). */

export type AuditEvent =
  | "rate_limited"
  | "exam.get"
  | "exam.submit"
  | "exam.denied"
  | "stage.get"
  | "stage.denied"
  | "auth.handoff"
  | "auth.login_ok"
  | "auth.login_fail"
  | "security.alert";

export function auditLog(
  event: AuditEvent,
  detail: Record<string, unknown> = {},
) {
  const safe: Record<string, unknown> = { event, at: new Date().toISOString() };
  for (const [k, v] of Object.entries(detail)) {
    if (k === "email" && typeof v === "string") {
      const at = v.indexOf("@");
      safe.email = at > 0 ? `***${v.slice(at)}` : "(redacted)";
      continue;
    }
    if (typeof v === "string" && v.length > 120) {
      safe[k] = `${v.slice(0, 120)}…`;
      continue;
    }
    safe[k] = v;
  }
  console.info("[audit]", JSON.stringify(safe));
}
