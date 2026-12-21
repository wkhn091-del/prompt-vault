/** Shared (client + server) shape of the model picker. */

export type ModelGroup = "auto" | "free" | "premium";

export type ModelOption = {
  /** "auto" = Gemini chain; "or:<openrouter id>" = one OpenRouter model. */
  id: string;
  label: string;
  group: ModelGroup;
  /** Short Hebrew note under the name. */
  note: string;
  /** Can this user run it right now? */
  available: boolean;
  /** Why not, when unavailable. */
  lockedReason?: "need_openrouter_key";
};

export type ModelsResponse = {
  options: ModelOption[];
  openrouter: { connected: boolean; last4: string; siteKey: boolean; storage: boolean };
};

export const AUTO_MODEL = "auto";
export const OR_PREFIX = "or:";
