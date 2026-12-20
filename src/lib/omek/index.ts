import "server-only";
import { dbRowToEntry, listDbAssetRows, listDbLinks } from "./db";
import { getStaticIndex, toPublicAsset, type IndexEntry } from "./static-index";
import { tierAllows } from "./taxonomy";
import type { AccessTier, VaultAsset } from "./types";

/** Static catalog + admin assets + admin video links, merged. */
export async function getFullIndex(): Promise<IndexEntry[]> {
  const base = getStaticIndex();
  const [rows, links] = await Promise.all([listDbAssetRows(), listDbLinks()]);
  if (!rows.length && !links.length) return base;

  const merged: IndexEntry[] = [...rows.map(dbRowToEntry), ...base.map((e) => ({ ...e }))];
  if (links.length) {
    const byId = new Map(merged.map((e) => [e.id, e]));
    for (const l of links) {
      const video = byId.get(l.video_id);
      const asset = byId.get(l.asset_id);
      if (!video || !asset) continue;
      if (!video.related.includes(asset.id)) video.related = [asset.id, ...video.related];
      if (!asset.related.includes(video.id)) asset.related = [video.id, ...asset.related];
    }
  }
  return merged;
}

export async function findEntry(id: string): Promise<IndexEntry | null> {
  const all = await getFullIndex();
  return all.find((e) => e.id === id) ?? null;
}

export type PublicAsset = VaultAsset & { locked: boolean };

/** Client-safe view: no body; external href hidden while locked. */
export function forViewer(e: IndexEntry, tier: AccessTier): PublicAsset {
  const locked = !tierAllows(tier, e.access);
  const pub = toPublicAsset(e);
  return {
    ...pub,
    href: locked ? undefined : pub.href,
    videoUrl: locked ? null : pub.videoUrl,
    locked,
  };
}
