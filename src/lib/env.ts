import "server-only";
import { z } from "zod";

/**
 * Server-only env. Secrets never belong in env-public / client bundles.
 */
const serverEnvSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20).optional(),
  MCP_OAUTH_SECRET: z.string().min(16).optional(),
  MCP_API_KEY: z.string().min(8).optional(),
  ADMIN_EMAILS: z.string().optional(),
  SECURITY_ALERT_WEBHOOK: z.string().url().optional(),
  TURNSTILE_SECRET_KEY: z.string().min(10).optional(),
  UPSTASH_REDIS_REST_URL: z.string().url().optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().min(8).optional(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cached: ServerEnv | null = null;

export function getServerEnv(): ServerEnv {
  if (cached) return cached;
  const parsed = serverEnvSchema.safeParse({
    SUPABASE_SERVICE_ROLE_KEY:
      process.env.SUPABASE_SERVICE_ROLE_KEY || undefined,
    MCP_OAUTH_SECRET: process.env.MCP_OAUTH_SECRET || undefined,
    MCP_API_KEY: process.env.MCP_API_KEY || undefined,
    ADMIN_EMAILS: process.env.ADMIN_EMAILS || undefined,
    SECURITY_ALERT_WEBHOOK:
      process.env.SECURITY_ALERT_WEBHOOK || undefined,
    TURNSTILE_SECRET_KEY: process.env.TURNSTILE_SECRET_KEY || undefined,
    UPSTASH_REDIS_REST_URL:
      process.env.UPSTASH_REDIS_REST_URL || undefined,
    UPSTASH_REDIS_REST_TOKEN:
      process.env.UPSTASH_REDIS_REST_TOKEN || undefined,
  });
  if (!parsed.success) {
    const msg = parsed.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ");
    throw new Error(`Invalid server env: ${msg}`);
  }
  const prod =
    process.env.NODE_ENV === "production" || process.env.VERCEL === "1";
  if (prod && !parsed.data.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY is required in production");
  }
  if (prod && !parsed.data.MCP_OAUTH_SECRET && !parsed.data.MCP_API_KEY) {
    throw new Error(
      "MCP_OAUTH_SECRET (or MCP_API_KEY) is required in production",
    );
  }
  if (prod && !parsed.data.ADMIN_EMAILS) {
    throw new Error("ADMIN_EMAILS is required in production");
  }
  cached = parsed.data;
  return cached;
}
