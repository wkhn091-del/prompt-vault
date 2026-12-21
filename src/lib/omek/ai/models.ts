import "server-only";
import type { AccessTier } from "../types";

/**
 * Model chains, strongest first. If a model is missing, over quota or
 * failing, the assistant moves to the next one by itself.
 * Override with comma-separated env vars without touching code:
 * OMEK_AI_MODELS_FREE, OMEK_AI_MODELS_COURSE, OMEK_AI_MODELS_PRO, OMEK_AI_MODELS_TASTE.
 */
const DEFAULTS = {
  free: ["gemini-3.6-flash", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"],
  course: ["gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"],
  pro: ["gemini-4-argon", "gemini-3.1-pro-preview", "gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite"],
  taste: ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.6-flash"],
} as const;

function fromEnv(name: string): string[] | null {
  const raw = process.env[name]?.trim();
  if (!raw) return null;
  const list = raw.split(",").map((m) => m.trim()).filter((m) => /^[a-z0-9.\-]+$/i.test(m));
  return list.length ? list : null;
}

export type ChainKind = "free" | "course" | "pro" | "taste";

export function chainFor(kind: ChainKind): string[] {
  const env = fromEnv(`OMEK_AI_MODELS_${kind.toUpperCase()}`);
  return env ?? [...DEFAULTS[kind]];
}

export function chainKindForTier(tier: AccessTier): Exclude<ChainKind, "taste"> {
  if (tier === "pro" || tier === "admin") return "pro";
  if (tier === "course") return "course";
  return "free";
}

/** Keep the chain order, but only models this key can actually use. */
export function intersectAvailable(chain: string[], available: string[]): string[] {
  if (!available.length) return chain;
  const set = new Set(available);
  const kept = chain.filter((m) => set.has(m));
  return kept.length ? kept : chain;
}

/** Answer length per plan. */
export function maxTokensFor(kind: ChainKind): number {
  return kind === "pro" ? 16384 : kind === "course" ? 12288 : kind === "free" ? 8192 : 6144;
}

/** How much conversation (in characters) the model sees per turn. */
export function historyBudget(kind: ChainKind): number {
  return kind === "pro" ? 240_000 : kind === "course" ? 160_000 : kind === "free" ? 100_000 : 60_000;
}

/** Daily questions on the studio's server key, for people without their own key. */
export function tasteLimit(tier: AccessTier): number {
  const env = Number(process.env[`OMEK_AI_TASTE_${tier.toUpperCase()}`]);
  if (Number.isFinite(env) && env >= 0) return env;
  return tier === "admin" ? 1000 : tier === "pro" ? 10 : tier === "course" ? 6 : 3;
}

export function modelLabel(model: string): string {
  if (/pro|argon|ultra/i.test(model)) return "המודל החזק";
  if (/lite/i.test(model)) return "המודל המהיר";
  return "המודל המאוזן";
}
