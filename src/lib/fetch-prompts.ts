import type { PromptDTO } from "./types";

export type PromptsLoadResult = {
  prompts: PromptDTO[];
  error: string | null;
};

const TIMEOUT_MS = 6_000;
const RETRIES = 1;
const CACHE_TTL_MS = 60_000;
const STORAGE_KEY = "pv-prompts-cache-v1";

let cachedPrompts: PromptDTO[] | null = null;
let cachedAt = 0;
let inflight: Promise<PromptsLoadResult> | null = null;

export function readPersistedPrompts(): PromptDTO[] | null {
  if (cachedPrompts) return cachedPrompts;
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { prompts?: PromptDTO[] };
    if (Array.isArray(parsed?.prompts) && parsed.prompts.length > 0) {
      cachedPrompts = parsed.prompts;
      return parsed.prompts;
    }
  } catch {
    /* ignore */
  }
  return null;
}

function persistPrompts(prompts: PromptDTO[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ prompts, savedAt: Date.now() }),
    );
  } catch {
    /* quota */
  }
}

export function invalidatePromptsCache() {
  cachedPrompts = null;
  cachedAt = 0;
  if (typeof window !== "undefined") {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
  }
}

async function fetchOnce(signal: AbortSignal): Promise<PromptsLoadResult> {
  const res = await fetch("/api/prompts", {
    signal,
    headers: { Accept: "application/json" },
  });
  const data = (await res.json().catch(() => ({}))) as {
    prompts?: PromptDTO[];
    error?: string;
  };

  if (!res.ok) {
    return {
      prompts: [],
      error: data.error ?? `Failed to load prompts (${res.status})`,
    };
  }

  return {
    prompts: (data.prompts ?? []) as PromptDTO[],
    error: null,
  };
}

/** Fast, resilient list fetch — in-memory cache + in-flight dedupe + short retries. */
export async function loadPromptsList(
  outerSignal?: AbortSignal,
  opts?: { force?: boolean },
): Promise<PromptsLoadResult> {
  if (
    !opts?.force &&
    cachedPrompts &&
    Date.now() - cachedAt < CACHE_TTL_MS
  ) {
    return { prompts: cachedPrompts, error: null };
  }

  if (inflight) {
    return inflight;
  }

  inflight = (async () => {
    let lastError = "Failed to load prompts (network)";

    for (let attempt = 0; attempt <= RETRIES; attempt++) {
      if (outerSignal?.aborted) {
        return { prompts: [], error: lastError };
      }

      const ctrl = new AbortController();
      const onAbort = () => ctrl.abort();
      outerSignal?.addEventListener("abort", onAbort, { once: true });
      const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);

      try {
        const result = await fetchOnce(ctrl.signal);
        clearTimeout(timer);
        outerSignal?.removeEventListener("abort", onAbort);
        if (!result.error) {
          cachedPrompts = result.prompts;
          cachedAt = Date.now();
          persistPrompts(result.prompts);
          return result;
        }
        lastError = result.error;
        if (result.error.includes("(4") && !result.error.includes("(429)")) {
          return result;
        }
      } catch {
        clearTimeout(timer);
        outerSignal?.removeEventListener("abort", onAbort);
        lastError = "Failed to load prompts (network)";
      }

      if (attempt < RETRIES) {
        await new Promise((r) => setTimeout(r, 350 * (attempt + 1)));
      }
    }

    return { prompts: [], error: lastError };
  })().finally(() => {
    inflight = null;
  });

  return inflight;
}
