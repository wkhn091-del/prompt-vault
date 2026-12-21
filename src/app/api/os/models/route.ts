import { NextResponse } from "next/server";
import { NO_STORE } from "@/lib/omek/auth";
import { getProviderKeyStatus, keyStorageReady } from "@/lib/omek/ai/keys";
import { AUTO_MODEL, OR_PREFIX, type ModelOption, type ModelsResponse } from "@/lib/omek/ai/model-options";
import { FREE_ROUTER, pickerModels } from "@/lib/omek/ai/openrouter";
import { siteOpenRouterKey } from "@/lib/omek/ai/openrouter-chat";
import { getViewer } from "@/lib/omek/tiers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function ctx(n: number): string {
  return n >= 1_000_000 ? `${Math.round(n / 100_000) / 10}M` : `${Math.round(n / 1000)}K`;
}

/** The chat's model picker: Gemini auto, free OpenRouter models, and premium ones. Never includes keys. */
export async function GET(req: Request) {
  const viewer = await getViewer(req);
  if (!viewer.signedIn || !viewer.user) return NextResponse.json({ error: "signin" }, { status: 401, headers: NO_STORE });

  const or = await getProviderKeyStatus(viewer.user.id, "openrouter");
  const siteKey = Boolean(siteOpenRouterKey());
  const canFree = or.hasKey || siteKey;
  const canPaid = or.hasKey || (siteKey && viewer.tier === "admin");
  const { free, premium } = await pickerModels();

  const options: ModelOption[] = [
    { id: AUTO_MODEL, label: "אוטומטי", group: "auto", note: "Gemini, המודל הכי טוב שזמין עכשיו", available: true },
    {
      id: `${OR_PREFIX}${FREE_ROUTER}`,
      label: "חינמי אוטומטי",
      group: "free",
      note: "OpenRouter בוחר מודל חינמי פנוי",
      available: canFree,
      ...(canFree ? {} : { lockedReason: "need_openrouter_key" as const }),
    },
    ...free.map((m) => ({
      id: `${OR_PREFIX}${m.id}`,
      label: m.name,
      group: "free" as const,
      note: `חינם · ${ctx(m.context)}${m.reasoning ? " · חושב" : ""}`,
      available: canFree,
      ...(canFree ? {} : { lockedReason: "need_openrouter_key" as const }),
    })),
    ...premium.map((m) => ({
      id: `${OR_PREFIX}${m.id}`,
      label: m.name,
      group: "premium" as const,
      note: `${m.id.split("/")[0]} · ${ctx(m.context)}${m.reasoning ? " · חושב" : ""}`,
      available: canPaid,
      ...(canPaid ? {} : { lockedReason: "need_openrouter_key" as const }),
    })),
  ];

  const body: ModelsResponse = {
    options,
    openrouter: { connected: or.hasKey, last4: or.last4, siteKey, storage: keyStorageReady() },
  };
  return NextResponse.json(body, { headers: NO_STORE });
}
