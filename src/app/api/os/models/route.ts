import { NextResponse } from "next/server";
import { NO_STORE } from "@/lib/omek/auth";
import { AUTO_ORDER } from "@/lib/omek/ai/architect-chat";
import { listProviderModels, rankModels, type DirectModel } from "@/lib/omek/ai/architect-providers";
import { getKeyStatus, getProviderKey, getProviderStatuses, getUserKey, keyStorageReady } from "@/lib/omek/ai/keys";
import { localClaudeAvailable } from "@/lib/omek/ai/local-claude";
import {
  AUTO_MODEL,
  LOCAL_CLAUDE,
  LOCK_PREFIX,
  PROVIDER_PREFIX,
  SUBSCRIPTIONS,
  SUB_PREFIX,
  type ModelOption,
  type ModelsResponse,
  type ProviderId,
} from "@/lib/omek/ai/model-options";
import { chainFor, chainKindForTier, modelLabel } from "@/lib/omek/ai/models";
import { FREE_ROUTER, listOpenRouterModels, pickerModels, type OrModel } from "@/lib/omek/ai/openrouter";
import { siteOpenRouterKey } from "@/lib/omek/ai/openrouter-chat";
import { getViewer } from "@/lib/omek/tiers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function ctx(n: number): string {
  if (!n) return "";
  return n >= 1_000_000 ? `${Math.round(n / 100_000) / 10}M` : `${Math.round(n / 1000)}K`;
}

/** Newest models of a vendor in OpenRouter's public catalog: what a locked provider would open. */
function previewFromCatalog(catalog: OrModel[], vendor: string, limit: number): OrModel[] {
  return catalog
    .filter((m) => m.id.startsWith(`${vendor}/`) && !m.free)
    .sort((a, b) => b.created - a.created)
    .slice(0, limit);
}

function lockedOptions(provider: ProviderId, names: string[], note: string, free = false): ModelOption[] {
  return names.map((name, i) => ({
    id: `${LOCK_PREFIX}${provider}:${i}`,
    label: name,
    group: provider,
    note,
    tags: free ? ["free", "locked"] : ["locked"],
    available: false,
    provider,
  }));
}

function directOptions(provider: ProviderId, models: DirectModel[], note: string, free = false): ModelOption[] {
  return models.map((m) => ({
    id: `${PROVIDER_PREFIX[provider]}${m.id}`,
    label: m.name,
    group: provider,
    note: m.name === m.id ? note : `${m.id} · ${note}`,
    tags: free ? ["free", "yours"] : ["yours"],
    available: true,
    provider,
  }));
}

/**
 * The picker: auto, subscription mode, local Claude Code, then every model of
 * every provider (open ones first, locked ones visible). Never includes keys.
 */
export async function GET(req: Request) {
  const viewer = await getViewer(req);
  if (!viewer.signedIn || !viewer.user) return NextResponse.json({ error: "signin" }, { status: 401, headers: NO_STORE });
  const userId = viewer.user.id;

  const [statuses, gemini, catalog, picks, local] = await Promise.all([
    getProviderStatuses(userId),
    getKeyStatus(userId),
    listOpenRouterModels(),
    pickerModels(),
    localClaudeAvailable(req),
  ]);
  const siteKey = Boolean(siteOpenRouterKey());
  const or = statuses.openrouter;

  // Direct providers: list everything the saved key can use.
  const direct: Partial<Record<ProviderId, DirectModel[]>> = {};
  await Promise.all(
    (["anthropic", "openai", "xai"] as const).map(async (p) => {
      if (!statuses[p].hasKey) return;
      const key = await getProviderKey(userId, p);
      if (!key) return;
      const listed = await listProviderModels(p, key);
      if (listed.ok) direct[p] = listed.models;
    }),
  );
  if (gemini.hasKey) {
    const own = await getUserKey(userId);
    const listed = own ? await listProviderModels("gemini", own.key) : null;
    direct.gemini = listed?.ok ? listed.models : rankModels(gemini.models.map((id) => ({ id, name: id, created: 0 })));
  }

  // What auto runs right now.
  const autoProvider = AUTO_ORDER.find((p) => direct[p]?.length);
  const autoNote = autoProvider
    ? `כרגע: ${direct[autoProvider]![0].name}`
    : gemini.hasKey
      ? `כרגע: Gemini (${modelLabel(chainFor(chainKindForTier(viewer.tier))[0] ?? "")}) על המפתח שלך`
      : "כרגע: Gemini על מכסת הטעימה של האתר";

  const options: ModelOption[] = [
    { id: AUTO_MODEL, label: "אוטומטי", group: "auto", note: autoNote, tags: [], available: true },
    ...SUBSCRIPTIONS.map((s) => ({
      id: `${SUB_PREFIX}${s.id}`,
      label: s.label,
      group: "subscription" as const,
      note: `מעתיקים ל-${s.site}, מדביקים את התשובה בחזרה. בלי API ובלי תשלום נוסף.`,
      tags: [] as ModelOption["tags"],
      available: true,
    })),
  ];
  if (local) {
    options.push({
      id: LOCAL_CLAUDE,
      label: "Claude Code (במחשב הזה)",
      group: "local",
      note: "רץ דרך Claude Code המותקן אצלך, על המנוי שלך. רק ב-localhost.",
      tags: ["yours"],
      available: true,
    });
  }

  // OpenRouter: every free model; paid ones open with a key.
  const canFree = or.hasKey || siteKey;
  const freeModels = catalog.filter((m) => m.free && m.id !== FREE_ROUTER && m.context >= 16_000).sort((a, b) => b.created - a.created);
  const orFreeTags: ModelOption["tags"] = or.hasKey ? ["free", "yours"] : canFree ? ["free"] : ["free", "locked"];
  options.push(
    {
      id: `${PROVIDER_PREFIX.openrouter}${FREE_ROUTER}`,
      label: "חינמי אוטומטי (OpenRouter)",
      group: "openrouter",
      note: "בוחר לבד מודל חינמי פנוי",
      tags: orFreeTags,
      available: canFree,
      provider: "openrouter",
    },
    ...freeModels.map((m) => ({
      id: `${PROVIDER_PREFIX.openrouter}${m.id}`,
      label: m.name,
      group: "openrouter" as const,
      note: `${m.id.split("/")[0]} · ${ctx(m.context)}${m.reasoning ? " · חושב" : ""}`,
      tags: orFreeTags,
      available: canFree,
      provider: "openrouter" as const,
    })),
  );
  const canPaid = or.hasKey || (siteKey && viewer.tier === "admin");
  const paid = canPaid
    ? catalog.filter((m) => !m.free && m.context >= 16_000).sort((a, b) => b.created - a.created).slice(0, 400)
    : picks.premium;
  options.push(
    ...paid.map((m) => ({
      id: canPaid ? `${PROVIDER_PREFIX.openrouter}${m.id}` : `${LOCK_PREFIX}openrouter:${m.id}`,
      label: m.name,
      group: "openrouter" as const,
      note: `${m.id.split("/")[0]} · ${ctx(m.context)}${m.reasoning ? " · חושב" : ""} · קרדיט OpenRouter`,
      tags: (canPaid ? ["yours"] : ["locked"]) as ModelOption["tags"],
      available: canPaid,
      provider: "openrouter" as const,
    })),
  );

  // Gemini: free tier on the user's own AI Studio key.
  if (direct.gemini?.length) {
    options.push(...directOptions("gemini", direct.gemini, "Google AI Studio · שכבה חינמית", true));
  } else {
    const names = previewFromCatalog(catalog, "google", 5)
      .filter((m) => /gemini/i.test(m.id))
      .map((m) => m.name);
    options.push(...lockedOptions("gemini", names.length ? names : ["Gemini Pro", "Gemini Flash"], "חינם עם מפתח AI Studio (דקה אחת)", true));
  }

  // Anthropic / OpenAI / xAI: everything the key opens, or a locked preview.
  const vendors: [Exclude<ProviderId, "openrouter" | "gemini">, string, string][] = [
    ["anthropic", "anthropic", "Anthropic API"],
    ["openai", "openai", "OpenAI API"],
    ["xai", "x-ai", "xAI API"],
  ];
  for (const [p, vendor, note] of vendors) {
    if (direct[p]?.length) options.push(...directOptions(p, direct[p]!, note));
    else options.push(...lockedOptions(p, previewFromCatalog(catalog, vendor, 4).map((m) => m.name), "דורש מפתח API וקרדיט"));
  }

  const body: ModelsResponse = {
    options,
    providers: {
      openrouter: { connected: or.hasKey, last4: or.last4 },
      gemini: { connected: gemini.hasKey, last4: gemini.last4 },
      anthropic: { connected: statuses.anthropic.hasKey, last4: statuses.anthropic.last4 },
      openai: { connected: statuses.openai.hasKey, last4: statuses.openai.last4 },
      xai: { connected: statuses.xai.hasKey, last4: statuses.xai.last4 },
    },
    openrouterSiteKey: siteKey,
    storage: keyStorageReady(),
    autoNote,
  };
  return NextResponse.json(body, { headers: NO_STORE });
}
