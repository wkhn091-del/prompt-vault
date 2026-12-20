import "server-only";
import { createServiceClient, hasSupabaseEnv } from "@/lib/supabase";
import { classify, tokenize } from "./taxonomy";
import {
  ACCESS_TIERS,
  ASSET_KINDS,
  PROJECT_TYPES,
  WORK_STAGES,
  type AccessTier,
  type AssetKind,
  type ProjectType,
  type WorkStage,
} from "./types";
import type { IndexEntry } from "./static-index";

/** Row shape of public.vault_assets (admin-managed). */
export type DbAssetRow = {
  id: string;
  kind: string;
  title: string;
  summary: string | null;
  body: string | null;
  category: string | null;
  project_types: string[] | null;
  stages: string[] | null;
  access: string | null;
  tags: string[] | null;
  href: string | null;
  video_url: string | null;
  published: boolean | null;
  created_at: string;
};

export type DbLinkRow = { video_id: string; asset_id: string };

function hasService(): boolean {
  return hasSupabaseEnv() && Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);
}

const TTL = 30_000;
let assetCache: { at: number; rows: DbAssetRow[] } | null = null;
let linkCache: { at: number; rows: DbLinkRow[] } | null = null;

export function invalidateOsDbCache() {
  assetCache = null;
  linkCache = null;
}

/** Published admin assets. Missing table / env → []. */
export async function listDbAssetRows(opts: { includeDrafts?: boolean } = {}): Promise<DbAssetRow[]> {
  if (!hasService()) return [];
  if (!opts.includeDrafts && assetCache && Date.now() - assetCache.at < TTL) {
    return assetCache.rows;
  }
  try {
    const db = createServiceClient();
    let q = db
      .from("vault_assets")
      .select("id, kind, title, summary, body, category, project_types, stages, access, tags, href, video_url, published, created_at")
      .order("created_at", { ascending: false })
      .limit(2000);
    if (!opts.includeDrafts) q = q.eq("published", true);
    const { data, error } = await q;
    if (error || !data) return [];
    const rows = data as DbAssetRow[];
    if (!opts.includeDrafts) assetCache = { at: Date.now(), rows };
    return rows;
  } catch {
    return [];
  }
}

export async function listDbLinks(): Promise<DbLinkRow[]> {
  if (!hasService()) return [];
  if (linkCache && Date.now() - linkCache.at < TTL) return linkCache.rows;
  try {
    const db = createServiceClient();
    const { data, error } = await db
      .from("vault_asset_links")
      .select("video_id, asset_id")
      .limit(5000);
    if (error || !data) return [];
    linkCache = { at: Date.now(), rows: data as DbLinkRow[] };
    return linkCache.rows;
  } catch {
    return [];
  }
}

function pick<T extends string>(list: readonly T[], vals: string[] | null | undefined): T[] {
  return (vals ?? []).filter((v): v is T => (list as readonly string[]).includes(v));
}

export function dbRowToEntry(row: DbAssetRow): IndexEntry {
  const kind: AssetKind = (ASSET_KINDS as readonly string[]).includes(row.kind)
    ? (row.kind as AssetKind)
    : "format";
  const text = `${row.title} ${row.summary ?? ""} ${(row.tags ?? []).join(" ")}`;
  const auto = classify(text);
  let projectTypes: ProjectType[] = pick(PROJECT_TYPES, row.project_types);
  let stages: WorkStage[] = pick(WORK_STAGES, row.stages);
  if (!projectTypes.length) projectTypes = auto.projectTypes.length ? auto.projectTypes : ["business_site"];
  if (!stages.length) stages = auto.stages.length ? auto.stages : ["build"];
  const access: AccessTier = (ACCESS_TIERS as readonly string[]).includes(row.access ?? "")
    ? (row.access as AccessTier)
    : "pro";
  const body = (row.body ?? "").trim();
  return {
    id: `db:${row.id}`,
    kind,
    title: row.title,
    summary: (row.summary ?? "").slice(0, 240),
    category: row.category || "נוסף לאחרונה",
    categoryId: `db-${kind}`,
    projectTypes,
    stages,
    access,
    tags: row.tags ?? [],
    href: row.href ?? undefined,
    copyable: body.length > 0,
    videoUrl: row.video_url,
    related: [],
    source: "db",
    body: () => body,
    haystack: tokenize(text).join(" "),
  };
}
