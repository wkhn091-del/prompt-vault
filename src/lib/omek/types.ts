/**
 * Omek OS — shared types for the unified vault index.
 * Safe for client and server (no secrets, no bodies).
 */

export const PROJECT_TYPES = [
  "landing_page",
  "business_site",
  "3d_site",
  "game",
  "app",
  "video_reels",
  "agent_bot",
  "sales",
] as const;
export type ProjectType = (typeof PROJECT_TYPES)[number];

export const WORK_STAGES = [
  "spec",
  "design",
  "build",
  "qa",
  "marketing",
  "sales",
] as const;
export type WorkStage = (typeof WORK_STAGES)[number];

export const ACCESS_TIERS = ["free", "course", "pro", "admin"] as const;
export type AccessTier = (typeof ACCESS_TIERS)[number];

export const ASSET_KINDS = ["format", "skill", "video", "template"] as const;
export type AssetKind = (typeof ASSET_KINDS)[number];

/** Where an asset's body comes from — never sent to the client in the index. */
export type AssetSource =
  | "sites"
  | "tools"
  | "template"
  | "lesson"
  | "db";

/** One searchable item in the unified library (metadata only). */
export type VaultAsset = {
  /** Stable id, prefixed by source: `fmt:…`, `skl:…`, `tpl:…`, `vid:…`, `db:…` */
  id: string;
  kind: AssetKind;
  title: string;
  summary: string;
  /** Pack / category label (Hebrew) */
  category: string;
  categoryId: string;
  projectTypes: ProjectType[];
  stages: WorkStage[];
  access: AccessTier;
  tags: string[];
  /** External reference (Drive / GitHub / Academy) — never the protected body */
  href?: string;
  /** True when a copyable body exists behind /api/os/asset/[id] */
  copyable: boolean;
  /** Video playback URL (admin-attached) — videos only */
  videoUrl?: string | null;
  /** SiteForge lesson path for lesson entries */
  academyPath?: string;
  /** Linked asset ids (video ↔ formats/skills) */
  related: string[];
  source: AssetSource;
};

export type ViewerTier = {
  tier: AccessTier;
  signedIn: boolean;
  email: string | null;
};
