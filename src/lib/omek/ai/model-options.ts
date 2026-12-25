/** Shared (client + server) shape of the model picker and the provider hub. */

export type ProviderId = "openrouter" | "gemini" | "anthropic" | "openai" | "xai";
export type SubscriptionTarget = "claude" | "chatgpt" | "gemini";

/** Picker sections. Provider sections hold that provider's models. */
export type ModelGroup = "auto" | "subscription" | "local" | ProviderId;

/**
 * free   — runs with no credit card (OpenRouter :free, Google AI Studio free tier).
 * yours  — belongs to a provider this user connected.
 * locked — needs a key (or paid credit) the user has not connected yet.
 */
export type ModelTag = "free" | "yours" | "locked";

export type ModelOption = {
  /**
   * "auto" | "sub:<target>" | "local:claude-code" |
   * "<prefix><provider model id>" (see PROVIDER_PREFIX) |
   * "lock:<provider>:<n>" for a visible-but-locked model (never sent to the server).
   */
  id: string;
  label: string;
  group: ModelGroup;
  /** Short Hebrew note under the name. */
  note: string;
  tags: ModelTag[];
  /** Can this user run it right now? */
  available: boolean;
  /** The provider whose connect dialog a locked model opens. */
  provider?: ProviderId;
};

export type ProviderStatus = { connected: boolean; last4: string };

export type ModelsResponse = {
  options: ModelOption[];
  providers: Record<ProviderId, ProviderStatus>;
  /** The studio's OpenRouter key runs free models as a daily taste. */
  openrouterSiteKey: boolean;
  /** Encrypted key storage is configured on this deployment. */
  storage: boolean;
  /** What "auto" would run right now, in Hebrew. */
  autoNote: string;
};

export const AUTO_MODEL = "auto";
export const OR_PREFIX = "or:";
export const SUB_PREFIX = "sub:";
export const LOCAL_CLAUDE = "local:claude-code";
export const LOCK_PREFIX = "lock:";

export const PROVIDER_PREFIX: Record<ProviderId, string> = {
  openrouter: OR_PREFIX,
  gemini: "gm:",
  anthropic: "an:",
  openai: "oa:",
  xai: "xa:",
};

/** "an:claude-x" → { provider: "anthropic", modelId: "claude-x" }. */
export function parseModelId(id: string | null | undefined): { provider: ProviderId; modelId: string } | null {
  if (!id) return null;
  for (const [provider, prefix] of Object.entries(PROVIDER_PREFIX) as [ProviderId, string][]) {
    if (id.startsWith(prefix) && id.length > prefix.length) return { provider, modelId: id.slice(prefix.length) };
  }
  return null;
}

export function subscriptionTarget(id: string | null | undefined): SubscriptionTarget | null {
  if (!id?.startsWith(SUB_PREFIX)) return null;
  const t = id.slice(SUB_PREFIX.length);
  return t === "claude" || t === "chatgpt" || t === "gemini" ? t : null;
}

export type ProviderMeta = {
  id: ProviderId;
  name: string;
  /** One line under the name in the hub. */
  blurb: string;
  keysUrl: string;
  keysLabel: string;
  placeholder: string;
  /** Two short steps for getting a key. */
  steps: [string, string];
  free: boolean;
};

export const PROVIDERS: ProviderMeta[] = [
  {
    id: "openrouter",
    name: "OpenRouter",
    blurb: "מפתח אחד לעשרות מודלים, כולל כל המודלים החינמיים (:free) בלי כרטיס אשראי.",
    keysUrl: "https://openrouter.ai/settings/keys",
    keysLabel: "openrouter.ai/settings/keys",
    placeholder: "sk-or-v1-…",
    steps: ["נכנסים עם Google ולוחצים Create Key.", "מעתיקים ומדביקים כאן. מודלים חינמיים עובדים גם בלי קרדיט."],
    free: true,
  },
  {
    id: "gemini",
    name: "Google Gemini",
    blurb: "מפתח חינמי לגמרי מ-Google AI Studio. בלי כרטיס אשראי, דקה אחת.",
    keysUrl: "https://aistudio.google.com/apikey",
    keysLabel: "aistudio.google.com/apikey",
    placeholder: "AIza…",
    steps: ["נכנסים עם חשבון Google ולוחצים Create API key.", "מעתיקים את המפתח ומדביקים כאן. כל מודלי Gemini נפתחים."],
    free: true,
  },
  {
    id: "anthropic",
    name: "Anthropic (Claude)",
    blurb: "כל דגמי Claude ישירות מ-Anthropic. התשלום לפי שימוש, בחשבון שלך.",
    keysUrl: "https://console.anthropic.com/settings/keys",
    keysLabel: "console.anthropic.com/settings/keys",
    placeholder: "sk-ant-…",
    steps: ["נכנסים ל-Console, טוענים קרדיט ולוחצים Create Key.", "מעתיקים את המפתח (מתחיל ב-sk-ant-) ומדביקים כאן."],
    free: false,
  },
  {
    id: "openai",
    name: "OpenAI (ChatGPT)",
    blurb: "כל דגמי GPT ישירות מ-OpenAI. התשלום לפי שימוש, בחשבון שלך.",
    keysUrl: "https://platform.openai.com/api-keys",
    keysLabel: "platform.openai.com/api-keys",
    placeholder: "sk-proj-…",
    steps: ["נכנסים ל-Platform, טוענים קרדיט ולוחצים Create new secret key.", "מעתיקים את המפתח (מתחיל ב-sk-) ומדביקים כאן."],
    free: false,
  },
  {
    id: "xai",
    name: "xAI (Grok)",
    blurb: "כל דגמי Grok ישירות מ-xAI. התשלום לפי שימוש, בחשבון שלך.",
    keysUrl: "https://console.x.ai/",
    keysLabel: "console.x.ai",
    placeholder: "xai-…",
    steps: ["נכנסים ל-Console, טוענים קרדיט ופותחים API Keys.", "יוצרים מפתח (מתחיל ב-xai-) ומדביקים כאן."],
    free: false,
  },
];

export const SUBSCRIPTIONS: { id: SubscriptionTarget; label: string; site: string }[] = [
  { id: "claude", label: "Claude (מנוי אישי)", site: "Claude" },
  { id: "chatgpt", label: "ChatGPT (מנוי אישי)", site: "ChatGPT" },
  { id: "gemini", label: "Gemini (מנוי אישי)", site: "Gemini" },
];

export const TAG_LABEL: Record<ModelTag, string> = {
  free: "חינם",
  yours: "פתוח אצלך",
  locked: "דורש מפתח / קרדיט",
};
