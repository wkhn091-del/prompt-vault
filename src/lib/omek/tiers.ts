import "server-only";
import type { User } from "@supabase/supabase-js";
import { userIsAdmin } from "@/lib/admin";
import { createServiceClient, hasSupabaseEnv } from "@/lib/supabase";
import { getOsRequestUser } from "./auth";
import { tierAllows } from "./taxonomy";
import type { AccessTier, ProjectType, ViewerTier } from "./types";

const VALID: AccessTier[] = ["free", "course", "pro", "admin"];

/** Tier row from public.user_tiers (service role). Missing table → free. */
export async function readStoredTier(userId: string): Promise<AccessTier> {
  if (!hasSupabaseEnv() || !process.env.SUPABASE_SERVICE_ROLE_KEY) return "free";
  try {
    const db = createServiceClient();
    const { data, error } = await db
      .from("user_tiers")
      .select("tier, expires_at")
      .eq("user_id", userId)
      .maybeSingle();
    if (error || !data) return "free";
    const tier = String(data.tier) as AccessTier;
    if (!VALID.includes(tier)) return "free";
    if (data.expires_at && new Date(data.expires_at).getTime() < Date.now()) {
      return "free";
    }
    return tier;
  } catch {
    return "free";
  }
}

export async function tierForUser(user: User | null): Promise<AccessTier> {
  if (!user) return "free";
  if (userIsAdmin(user)) return "admin";
  return readStoredTier(user.id);
}

/** Admin-only "view as" cookie — ignored for anyone whose real tier isn't admin. */
export const PREVIEW_COOKIE = "omek_preview_tier";

function readPreviewCookie(req: Request): AccessTier | null {
  const raw = (req.headers.get("cookie") || "")
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${PREVIEW_COOKIE}=`));
  const v = raw ? decodeURIComponent(raw.slice(PREVIEW_COOKIE.length + 1)) : "";
  return v === "free" || v === "course" || v === "pro" ? v : null;
}

export async function getViewer(
  req: Request,
): Promise<ViewerTier & { user: User | null; realTier: AccessTier; previewing: boolean }> {
  const user = await getOsRequestUser(req);
  const realTier = await tierForUser(user);
  // Only a real admin can look at the site as another plan; it never raises access.
  const preview = realTier === "admin" ? readPreviewCookie(req) : null;
  const tier = preview ?? realTier;
  return {
    tier,
    realTier,
    previewing: Boolean(preview),
    signedIn: Boolean(user),
    email: user?.email ?? null,
    user,
  };
}

/** Feature gates — one place for the whole product. */
export const FEATURES = {
  /** /forge project types per tier */
  forgeTypes: {
    free: ["landing_page"] as ProjectType[],
    course: ["landing_page", "business_site", "sales"] as ProjectType[],
  },
} as const;

export function canForge(tier: AccessTier, type: ProjectType): boolean {
  if (tierAllows(tier, "pro")) return true;
  if (tier === "course") return FEATURES.forgeTypes.course.includes(type);
  return FEATURES.forgeTypes.free.includes(type);
}

/** Free users get a preview blueprint (asset list + truncated prompt). */
export function forgeIsPreviewOnly(tier: AccessTier): boolean {
  return tier === "free";
}

export function canUseStudio(tier: AccessTier): boolean {
  return tierAllows(tier, "pro");
}

export function canUsePersonalMcp(tier: AccessTier): boolean {
  return tierAllows(tier, "pro");
}

export function canReadyToSell(tier: AccessTier): boolean {
  return tierAllows(tier, "course");
}

/** Tier for a known user id (MCP OAuth `sub` / personal token owner). */
export async function tierForUserId(userId: string): Promise<AccessTier> {
  if (!hasSupabaseEnv() || !process.env.SUPABASE_SERVICE_ROLE_KEY) return "free";
  try {
    const db = createServiceClient();
    const { data } = await db.auth.admin.getUserById(userId);
    if (data?.user && userIsAdmin(data.user)) return "admin";
  } catch {
    /* fall through to stored tier */
  }
  return readStoredTier(userId);
}
