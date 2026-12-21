import "server-only";
import { THOUGHT_CLOSE, THOUGHT_OPEN } from "./stream-protocol";

const BASE = "https://generativelanguage.googleapis.com/v1beta";

/** Abort a request only after this long with no new data. */
const IDLE_MS = 60_000;
/** Automatic "continue" rounds when an answer is cut or hits the length cap. */
const MAX_CONTINUATIONS = 3;
/** Stay well inside the route's maxDuration (300s) before starting another round. */
const CONTINUE_BEFORE_MS = 220_000;
const CONTINUE_PROMPT =
  "המשך בדיוק מהתו שבו נעצרת. אל תחזור על שום דבר שכבר כתבת, בלי הקדמה ובלי סיכום. אם נעצרת בתוך בלוק קוד, המשך בתוכו.";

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

type StreamMeta = { finishReason?: string };

type Chunk = { text: string; thought: boolean };

/** Yields text from a Gemini SSE stream, flagging thought-summary parts. */
async function* sseTexts(res: Response, meta: StreamMeta = {}): AsyncGenerator<Chunk> {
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
      const reason = json.candidates?.[0]?.finishReason;
      if (reason) meta.finishReason = reason;
      for (const p of json.candidates?.[0]?.content?.parts ?? []) {
        if (typeof p.text === "string" && p.text) yield { text: p.text, thought: Boolean(p.thought) };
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
  /** Stream thought summaries too, wrapped in THOUGHT_OPEN / THOUGHT_CLOSE. */
  thoughts?: boolean;
}): Promise<StreamResult> {
  const attempts: Attempt[] = [];
  const startedAt = Date.now();

  /**
   * Opens one streaming request. The timeout is an idle timer, reset on
   * every chunk, so a long answer that keeps flowing is never cut.
   */
  async function open(model: string, contents: GeminiContent[], thoughts: boolean) {
    const ctrl = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const bump = () => {
      clearTimeout(timer);
      timer = setTimeout(() => ctrl.abort(), IDLE_MS);
    };
    const onAbort = () => ctrl.abort();
    opts.signal?.addEventListener("abort", onAbort, { once: true });
    bump();
    const res = await fetch(`${BASE}/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": opts.key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: opts.system }] },
        contents,
        generationConfig: {
          temperature: 0.7,
          topP: 0.95,
          maxOutputTokens: opts.maxOutputTokens,
          ...(thoughts ? { thinkingConfig: { includeThoughts: true } } : {}),
        },
      }),
      cache: "no-store",
      signal: ctrl.signal,
    });
    const done = () => {
      clearTimeout(timer);
      opts.signal?.removeEventListener("abort", onAbort);
    };
    return { res, bump, done };
  }

  for (const model of opts.chain) {
    if (opts.signal?.aborted) break;
    let conn: Awaited<ReturnType<typeof open>>;
    let thoughts = Boolean(opts.thoughts);
    try {
      conn = await open(model, opts.contents, thoughts);
      // Some models reject thought summaries; ask again without them.
      if (conn.res.status === 400 && thoughts) {
        conn.done();
        thoughts = false;
        conn = await open(model, opts.contents, false);
      }
    } catch {
      attempts.push({ model, status: 0 });
      continue;
    }
    const res = conn.res;

    if (!res.ok) {
      conn.done();
      attempts.push({ model, status: res.status });
      // 401 / API_KEY_INVALID: no point trying other models with this key.
      if (res.status === 401) return { ok: false, reason: "bad_key", attempts };
      if (res.status === 400) {
        const text = await res.text().catch(() => "");
        if (/API_KEY_INVALID|API key not valid/i.test(text)) return { ok: false, reason: "bad_key", attempts };
      }
      continue;
    }

    let meta: StreamMeta = {};
    let iter = sseTexts(res, meta);
    let first: IteratorResult<Chunk>;
    try {
      first = await iter.next();
    } catch {
      conn.done();
      attempts.push({ model, status: 502 });
      continue;
    }
    if (first.done) {
      conn.done();
      attempts.push({ model, status: 204 });
      continue;
    }

    const enc = new TextEncoder();
    let written = "";
    let continuations = 0;
    /** Answer text is counted for "continue"; thoughts ride wrapped in markers. */
    const encode = (c: Chunk) => {
      if (c.thought) return enc.encode(`${THOUGHT_OPEN}${c.text}${THOUGHT_CLOSE}`);
      written += c.text;
      return enc.encode(c.text);
    };

    /** Asks the same model to pick up exactly where the answer stopped. */
    const resume = async (): Promise<boolean> => {
      if (continuations >= MAX_CONTINUATIONS || opts.signal?.aborted) return false;
      if (Date.now() - startedAt > CONTINUE_BEFORE_MS) return false;
      continuations += 1;
      conn.done();
      try {
        const next = await open(
          model,
          written
            ? [
                ...opts.contents,
                { role: "model", parts: [{ text: written }] },
                { role: "user", parts: [{ text: CONTINUE_PROMPT }] },
              ]
            : opts.contents,
          thoughts,
        );
        if (!next.res.ok) {
          next.done();
          return false;
        }
        conn = next;
        meta = {};
        iter = sseTexts(next.res, meta);
        return true;
      } catch {
        return false;
      }
    };

    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        conn.bump();
        controller.enqueue(encode(first.value));
      },
      async pull(controller) {
        for (;;) {
          try {
            const next = await iter.next();
            if (!next.done) {
              conn.bump();
              controller.enqueue(encode(next.value));
              return;
            }
            if (meta.finishReason === "MAX_TOKENS" && (await resume())) continue;
            conn.done();
            controller.close();
            return;
          } catch {
            if (await resume()) continue;
            conn.done();
            controller.enqueue(enc.encode("\n\n[התשובה נקטעה באמצע. אפשר לכתוב 'תמשיך'.]"));
            controller.close();
            return;
          }
        }
      },
      cancel() {
        conn.done();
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
