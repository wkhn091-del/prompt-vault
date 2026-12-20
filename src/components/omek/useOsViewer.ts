"use client";

import { useEffect, useState } from "react";
import { authFetch } from "@/lib/auth-fetch";
import type { AccessTier, ProjectType } from "@/lib/omek/types";

export type OsViewer = {
  ready: boolean;
  tier: AccessTier;
  /** True when the signed-in person is really an admin (even while previewing). */
  realAdmin: boolean;
  /** Admin is viewing the site as another plan. */
  previewing: boolean;
  signedIn: boolean;
  email: string | null;
  features: {
    forgeTypes: ProjectType[];
    forgePreviewOnly: boolean;
    studio: boolean;
    personalMcp: boolean;
    admin: boolean;
  };
};

const EMPTY: OsViewer = {
  ready: false,
  tier: "free",
  realAdmin: false,
  previewing: false,
  signedIn: false,
  email: null,
  features: {
    forgeTypes: ["landing_page"],
    forgePreviewOnly: true,
    studio: false,
    personalMcp: false,
    admin: false,
  },
};

let cached: OsViewer | null = null;
let inflight: Promise<OsViewer> | null = null;

async function load(): Promise<OsViewer> {
  if (cached) return cached;
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      const res = await authFetch("/api/os/me");
      if (!res.ok) return { ...EMPTY, ready: true };
      const body = (await res.json()) as Omit<OsViewer, "ready">;
      cached = { ...body, ready: true };
      return cached;
    } catch {
      return { ...EMPTY, ready: true };
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

/** Tier + feature flags for Omek OS pages (one request per session). */
export function useOsViewer(): OsViewer {
  const [v, setV] = useState<OsViewer>(cached ?? EMPTY);
  useEffect(() => {
    let alive = true;
    void load().then((next) => {
      if (alive) setV(next);
    });
    return () => {
      alive = false;
    };
  }, []);
  return v;
}

export function resetOsViewerCache() {
  cached = null;
}
