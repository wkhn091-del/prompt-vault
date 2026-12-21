import { NextResponse } from "next/server";
import { NO_STORE } from "@/lib/omek/auth";
import { forViewer, getFullIndex } from "@/lib/omek/index";
import { searchIndex } from "@/lib/omek/search";
import { getViewer } from "@/lib/omek/tiers";
import {
  ASSET_KINDS,
  PROJECT_TYPES,
  WORK_STAGES,
  type AssetKind,
  type ProjectType,
  type WorkStage,
} from "@/lib/omek/types";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function oneOf<T extends string>(list: readonly T[], v: string | null): T | null {
  return v && (list as readonly string[]).includes(v) ? (v as T) : null;
}

/** Unified library search: formats + skills + videos + business templates. */
export async function GET(req: Request) {
  const limited = rateLimit(`os-lib:${clientIp(req)}`, 120, 60_000);
  if (!limited.ok) {
    return NextResponse.json({ error: "Rate limit" }, { status: 429, headers: NO_STORE });
  }
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") || "").slice(0, 120);
  const projectType = oneOf<ProjectType>(PROJECT_TYPES, url.searchParams.get("type"));
  const stage = oneOf<WorkStage>(WORK_STAGES, url.searchParams.get("stage"));
  const kind = oneOf<AssetKind>(ASSET_KINDS, url.searchParams.get("kind"));
  const categoryId = url.searchParams.get("cat")?.slice(0, 80) || null;
  const offset = Math.max(0, Number(url.searchParams.get("offset")) || 0);
  const limit = Math.min(60, Math.max(1, Number(url.searchParams.get("limit")) || 36));

  const [viewer, all] = await Promise.all([getViewer(req), getFullIndex()]);
  const skipVideos = url.searchParams.get("skipVideos") === "1" && !kind;
  const hitsAll = searchIndex(all, { q, projectType, stage, kind, categoryId });
  const hits = skipVideos ? hitsAll.filter((e) => e.kind !== "video") : hitsAll;

  // Facets reflect the current query minus the facet itself.
  const facetBase = searchIndex(all, { q, kind, categoryId });
  const typeCounts = Object.fromEntries(
    PROJECT_TYPES.map((t) => [t, facetBase.filter((e) => e.projectTypes.includes(t)).length]),
  );
  const stageBase = searchIndex(all, { q, projectType, kind, categoryId });
  const stageCounts = Object.fromEntries(
    WORK_STAGES.map((s) => [s, stageBase.filter((e) => e.stages.includes(s)).length]),
  );
  const kindBase = searchIndex(all, { q, projectType, stage, categoryId });
  const kindCounts = Object.fromEntries(
    ASSET_KINDS.map((k) => [k, kindBase.filter((e) => e.kind === k).length]),
  );

  // Lessons first when a type is chosen — "watch, then copy".
  const ordered = projectType && !q
    ? [...hits.filter((e) => e.kind === "video"), ...hits.filter((e) => e.kind !== "video")]
    : hits;

  return NextResponse.json(
    {
      total: ordered.length,
      offset,
      items: ordered.slice(offset, offset + limit).map((e) => forViewer(e, viewer.tier)),
      facets: { types: typeCounts, stages: stageCounts, kinds: kindCounts },
      viewer: { tier: viewer.tier, signedIn: viewer.signedIn },
      catalogSize: all.length,
      catalogKinds: Object.fromEntries(ASSET_KINDS.map((k) => [k, all.filter((e) => e.kind === k).length])),
    },
    { headers: NO_STORE },
  );
}
