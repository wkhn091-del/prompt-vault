/** Best-effort security audit trail (server logs). No PII beyond email domain. */

export type AuditEvent =
  | "auth.admin_denied"
  | "auth.admin_ok"
  | "auth.login_ok"
  | "auth.login_fail"
  | "shop.unlock"
  | "shop.unlock_denied"
  | "shop.award"
  | "shop.award_denied"
  | "prompts.write"
  | "prompts.read_premium_denied"
  | "rate_limited"
  | "kit.denied"
  | "media.denied"
  | "media.ok"
  | "mcp.premium_denied"
  | "oauth.authorize"
  | "oauth.deny"
  | "security.alert";

const recentRateHits = new Map<string, number>();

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

  if (event === "rate_limited") {
    const ip = typeof detail.ip === "string" ? detail.ip : "unknown";
    const n = (recentRateHits.get(ip) || 0) + 1;
    recentRateHits.set(ip, n);
    if (n === 8 || n === 25) {
      void notifySecurityAlert("rate_limit_spike", { ip, hits: n, ...safe });
    }
  }
}

/** Optional webhook (Slack/Discord/etc). Set SECURITY_ALERT_WEBHOOK in env. */
export async function notifySecurityAlert(
  kind: string,
  detail: Record<string, unknown> = {},
) {
  const hook = process.env.SECURITY_ALERT_WEBHOOK?.trim();
  console.warn("[security.alert]", kind, JSON.stringify(detail));
  if (!hook) return;
  try {
    await fetch(hook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: `Prompt Vault security: ${kind}`,
        kind,
        detail,
        at: new Date().toISOString(),
      }),
      signal: AbortSignal.timeout(4000),
    });
  } catch {
    /* never break the request path for alerts */
  }
}
