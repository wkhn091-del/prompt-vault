/** Omek AI (the all-in-one chat) — shapes shared by the browser and the server. */

export type HubMedia = { kind: "image" | "video"; url: string; alt?: string };
export type HubToolEvent = { id: string; name: string; label: string; status: "running" | "done" | "error" | "ask" | "denied"; note?: string; detail?: string };

export type HubMessage = {
  role: "user" | "assistant";
  text: string;
  /** User attachments (uploaded image URLs). */
  images?: string[];
  /** Media the assistant produced (generated images, links found in tool results). */
  media?: HubMedia[];
  tools?: HubToolEvent[];
  /** Model label that answered. */
  model?: string;
};

export type HubChatSummary = { id: string; title: string; agent: string; updatedAt: string };
export type HubChat = HubChatSummary & { engine: string | null; messages: HubMessage[] };

/** Stream events from /api/os/hub/chat (one JSON object per line). */
export type HubEvent =
  | { t: "model"; label: string }
  | { t: "text"; d: string }
  | { t: "tool"; tool: HubToolEvent }
  | { t: "call"; call: { id: string; name: string; label: string; args: Record<string, unknown> } }
  | { t: "media"; media: HubMedia }
  | { t: "error"; code: string; message: string }
  | { t: "done"; chatId?: string | null };

export type HubAgent = { id: string; name: string; emoji: string; blurb: string; prompt: string };

export const HUB_AGENTS: HubAgent[] = [
  {
    id: "assistant",
    name: "עוזר אישי",
    emoji: "✦",
    blurb: "שואלים הכל: משימות, תזכורות, מיילים, תכנון",
    prompt: "You are the user's personal assistant. Be warm, fast and practical. When the user mentions a date, time or 'remind me', create a reminder with the tool.",
  },
  {
    id: "research",
    name: "חוקר",
    emoji: "◎",
    blurb: "מחקר מעמיק, השוואות וסיכומים עם מקורות",
    prompt: "You are a meticulous researcher. Structure answers with headings, compare options in tables, separate facts from assumptions, and say clearly what you are unsure about.",
  },
  {
    id: "marketing",
    name: "קופירייטר ושיווק",
    emoji: "✎",
    blurb: "פוסטים, מודעות, מיילים וקמפיינים בעברית חדה",
    prompt: "You are a senior Israeli copywriter and growth marketer. Write punchy, natural Hebrew. Offer 2-3 variants when writing copy, and suggest a visual when it helps (you can generate images).",
  },
  {
    id: "code",
    name: "מפתח",
    emoji: "</>",
    blurb: "קוד, דיבאג, ארכיטקטורה והסברים",
    prompt: "You are a senior software engineer. Give complete, runnable code in fenced blocks with the language, explain briefly, and point out edge cases and security issues.",
  },
  {
    id: "creator",
    name: "יוצר מדיה",
    emoji: "◐",
    blurb: "תמונות, עריכת תמונות, וידאו דרך Kolbo / Higgsfield",
    prompt: "You are a creative director. Turn rough ideas into precise visual prompts (subject, composition, lens, light, palette, style) and create the media with the available tools. After creating, suggest 2 short variations.",
  },
];

export type ImageEngine = "auto" | "openai" | "gemini" | "xai" | "kolbo" | "higgsfield";

export const IMAGE_ENGINES: { id: ImageEngine; label: string; note: string }[] = [
  { id: "auto", label: "אוטומטי", note: "המנוע הזמין הכי טוב" },
  { id: "openai", label: "GPT Image (OpenAI)", note: "מפתח OpenAI שלך" },
  { id: "gemini", label: "Gemini Nano Banana", note: "מפתח Gemini שלך (יש חינמי)" },
  { id: "xai", label: "Grok Imagine (xAI)", note: "מפתח xAI שלך" },
  { id: "kolbo", label: "Kolbo", note: "דרך מחבר Kolbo, קרדיטים של Kolbo" },
  { id: "higgsfield", label: "Higgsfield", note: "דרך מחבר Higgsfield, קרדיטים של Higgsfield" },
];

export type ConnectorPreset = { id: string; name: string; url: string; blurb: string; auth: "oauth" | "header" };

/** One-click connectors. Anything else: paste an MCP URL. */
export const CONNECTOR_PRESETS: ConnectorPreset[] = [
  { id: "kolbo", name: "Kolbo", url: "https://api.kolbo.ai/mcp", blurb: "תמונות, וידאו, מוזיקה, קול ועריכה", auth: "oauth" },
  { id: "higgsfield", name: "Higgsfield", url: "https://mcp.higgsfield.ai/mcp", blurb: "תמונות ווידאו קולנועיים, אווטארים", auth: "oauth" },
  { id: "notion", name: "Notion", url: "https://mcp.notion.com/mcp", blurb: "דפים, מסדי נתונים ומשימות", auth: "oauth" },
  { id: "linear", name: "Linear", url: "https://mcp.linear.app/mcp", blurb: "משימות ופרויקטים", auth: "oauth" },
  { id: "canva", name: "Canva", url: "https://mcp.canva.com/mcp", blurb: "עיצובים, פוסטים ומצגות", auth: "oauth" },
];

export type HubConnector = {
  id: string;
  name: string;
  url: string;
  authType: "oauth" | "header" | "none";
  status: "pending" | "connected" | "error";
  enabled: boolean;
  tools: { name: string; description: string }[];
};

export type HubReminder = { id: string; text: string; dueAt: string; done: boolean };

/** Engine id: "auto" | a model option id ("an:…", "oa:…", "xa:…", "gm:…", "or:…") | "bridge:<provider>:<model>". */
export type HubEngine = string;

export const HUB_LIMITS = {
  messageChars: 20_000,
  imagesPerMessage: 6,
  messagesPerChat: 300,
  toolRounds: 8,
} as const;
