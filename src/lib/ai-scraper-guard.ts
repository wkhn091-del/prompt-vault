/**
 * Block known AI / LLM URL-fetch scrapers (ChatGPT browse, Claude fetch, etc.).
 * Normal browsers and logged-in students are unaffected.
 */

/** Dedicated AI crawler tokens (also appear inside Mozilla UA strings). */
const AI_SCRAPER_UA =
  /GPTBot|ChatGPT-User|OAI-SearchBot|ClaudeBot|anthropic-ai|Claude-Web|Google-Extended|Bytespider|CCBot|meta-externalagent|cohere-ai|PerplexityBot|Amazonbot|Applebot-Extended|Diffbot|ImagesiftBot|Omgilibot|Omgili|YouBot|TimpiBot|Ai2Bot|AI2Bot|img2dataset|PetalBot|FriendlyCrawler|FacebookBot/i;

export function isAiScraperRequest(
  userAgent: string | null | undefined,
): boolean {
  const ua = (userAgent || "").trim();
  if (!ua) return false;
  return AI_SCRAPER_UA.test(ua);
}

export const AI_ROBOTS_AGENTS = [
  "GPTBot",
  "ChatGPT-User",
  "OAI-SearchBot",
  "ClaudeBot",
  "anthropic-ai",
  "Google-Extended",
  "Bytespider",
  "CCBot",
  "meta-externalagent",
  "cohere-ai",
  "PerplexityBot",
  "Amazonbot",
  "Applebot-Extended",
  "Diffbot",
  "ImagesiftBot",
] as const;
