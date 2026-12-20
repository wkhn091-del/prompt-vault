import { NextResponse } from "next/server";
import { NO_STORE } from "@/lib/omek/auth";
import {
  canUsePersonalMcp,
  canUseStudio,
  FEATURES,
  forgeIsPreviewOnly,
  getViewer,
} from "@/lib/omek/tiers";
import { PROJECT_TYPES } from "@/lib/omek/types";
import { tierAllows } from "@/lib/omek/taxonomy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Omek OS session flags — tier + feature gates for the UI (no secrets). */
export async function GET(req: Request) {
  const v = await getViewer(req);
  const forgeTypes = tierAllows(v.tier, "pro")
    ? [...PROJECT_TYPES]
    : v.tier === "course"
      ? FEATURES.forgeTypes.course
      : FEATURES.forgeTypes.free;
  return NextResponse.json(
    {
      tier: v.tier,
      realAdmin: v.realTier === "admin",
      previewing: v.previewing,
      signedIn: v.signedIn,
      email: v.email,
      features: {
        forgeTypes,
        forgePreviewOnly: forgeIsPreviewOnly(v.tier),
        studio: canUseStudio(v.tier),
        personalMcp: canUsePersonalMcp(v.tier),
        admin: v.tier === "admin",
      },
    },
    { headers: NO_STORE },
  );
}
