import "server-only";

const BASE = "https://generativelanguage.googleapis.com/v1beta";

export type GeminiContent = { role: "user" | "model"; parts: { text: string }[] };

type Attempt = { model: string; status: number };

export type StreamResult =
  | { ok: true; model: string; stream: ReadableStream<Uint8Array>; attempts: Attempt[] }
  | { ok: false; reason: "bad_key" | "quota" | "unavailable" | "blocked"; attempts: Attempt[] };

/**
 * Checks a key and lists the text models it can use.
 * Never logs or returns the key itself.
 */
export async function listModels(
  key: string,
): Promise<{ ok: true; models: string[] } | { ok: false; reason: "bad_key" | "unavailable" }> {
  try {
    const res = await fetch(`${BASE}/models?pageSize=200`, {
      headers: { "x-goog-api-key": key },
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    });
    if (res.status === 400 || res.status === 401 || res.status === 403) return { ok: false, reason: "bad_key" };
    if (!res.ok) return { ok: false, reason: "unavailable" };
    const body = (await res.json()) as {
      models?: { name?: string; supportedGenerationMethods?: string[] }[];
    };
    const models = (body.models ?? [])
      .filter((m) => m.supportedGenerationMethods?.includes("generateContent"))
      .map((m) => String(m.name ?? "").replace(/^models\//, ""))
      .filter((m) => /^gemini-/i.test(m));
    return { ok: true, models };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

/** Yields visible text from a Gemini SSE stream (thought parts are skipped). */
async function* sseTexts(res: Response): AsyncGenerator<string> {
  const reader = res.body!.getReader();
  const dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let idx: number;
    while ((idx = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, idx).trim();
      buf = buf.slice(idx + 1);
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (!data || data === "[DONE]") continue;
      let json: {
        error?: unknown;
        candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[];
      };
      try {
        json = JSON.parse(data);
      } catch {
        continue;
      }
      if (json.error) throw new Error("upstream-error");
      for (const p of json.candidates?.[0]?.content?.parts ?? []) {
        if (p.thought) continue;
        if (typeof p.text === "string" && p.text) yield p.text;
      }
    }
  }
}

/**
 * Streams a reply, trying each model in order until one answers.
 * Switches model on: missing model, over quota, server errors, timeouts,
 * or a stream that dies before its first word.
 */
export async function streamWithFallback(opts: {
  key: string;
  chain: string[];
  system: string;
  contents: GeminiContent[];
  maxOutputTokens: number;
  signal?: AbortSignal;
}): Promise<StreamResult> {
  const attempts: Attempt[] = [];
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: opts.system }] },
    contents: opts.contents,
    generationConfig: { temperature: 0.7, topP: 0.95, maxOutputTokens: opts.maxOutputTokens },
  });

  for (const model of opts.chain) {
    if (opts.signal?.aborted) break;
    let res: Response;
    try {
      res = await fetch(`${BASE}/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": opts.key },
        body,
        cache: "no-store",
        signal: opts.signal ? AbortSignal.any([opts.signal, AbortSignal.timeout(90_000)]) : AbortSignal.timeout(90_000),
      });
    } catch {
      attempts.push({ model, status: 0 });
      continue;
    }

    if (!res.ok) {
      attempts.push({ model, status: res.status });
      // 401 / API_KEY_INVALID: no point trying other models with this key.
      if (res.status === 401) return { ok: false, reason: "bad_key", attempts };
      if (res.status === 400) {
        const text = await res.text().catch(() => "");
        if (/API_KEY_INVALID|API key not valid/i.test(text)) return { ok: false, reason: "bad_key", attempts };
      }
      continue;
    }

    const iter = sseTexts(res);
    let first: IteratorResult<string>;
    try {
      first = await iter.next();
    } catch {
      attempts.push({ model, status: 502 });
      continue;
    }
    if (first.done) {
      attempts.push({ model, status: 204 });
      continue;
    }

    const enc = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(enc.encode(first.value));
      },
      async pull(controller) {
        try {
          const next = await iter.next();
          if (next.done) controller.close();
          else controller.enqueue(enc.encode(next.value));
        } catch {
          controller.enqueue(enc.encode("\n\n[התשובה נקטעה באמצע. אפשר לכתוב 'תמשיך'.]"));
          controller.close();
        }
      },
      cancel() {
        void iter.return(undefined);
      },
    });
    attempts.push({ model, status: 200 });
    return { ok: true, model, stream, attempts };
  }

  const statuses = attempts.map((a) => a.status);
  if (statuses.length && statuses.every((s) => s === 429)) return { ok: false, reason: "quota", attempts };
  if (statuses.some((s) => s === 204)) return { ok: false, reason: "blocked", attempts };
  if (statuses.some((s) => s === 429)) return { ok: false, reason: "quota", attempts };
  return { ok: false, reason: "unavailable", attempts };
}
