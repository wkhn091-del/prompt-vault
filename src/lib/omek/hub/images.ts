import "server-only";
import { getProviderKey, getUserKey } from "@/lib/omek/ai/keys";
import { fetchOwnMedia, storeMedia } from "./store";
import type { ImageEngine } from "./types";

export type ImageShape = "square" | "portrait" | "landscape";
export type ImageResult = { ok: true; url: string; engine: string } | { ok: false; code: string; message: string };

type Src = { mime: string; base64: string };
type Gen = { ok: true; bytes: Uint8Array; mime: string; label: string } | { ok: false; status: number; message: string };

const OPENAI_MODELS = ["gpt-image-2", "gpt-image-1.5", "gpt-image-1"];
const GEMINI_MODELS = ["gemini-nano-banana-2.1", "gemini-3.1-flash-lite-image", "gemini-3-pro-image"];
const XAI_MODELS = ["grok-imagine-image", "grok-2-image-1212", "grok-2-image"];

async function upstreamMessage(res: Response): Promise<string> {
  const t = await res.text().catch(() => "");
  try {
    const j = JSON.parse(t) as { error?: { message?: string } | string; message?: string };
    return (typeof j.error === "string" ? j.error : j.error?.message) || j.message || t.slice(0, 200);
  } catch {
    return t.slice(0, 200);
  }
}

async function openAi(key: string, prompt: string, shape: ImageShape, sources: Src[]): Promise<Gen> {
  const size = shape === "portrait" ? "1024x1536" : shape === "landscape" ? "1536x1024" : "1024x1024";
  let last: Gen = { ok: false, status: 0, message: "no model" };
  for (const model of OPENAI_MODELS) {
    let res: Response;
    if (sources.length) {
      const form = new FormData();
      form.set("model", model);
      form.set("prompt", prompt);
      form.set("size", size);
      sources.forEach((s, i) => form.append("image[]", new Blob([Buffer.from(s.base64, "base64")], { type: s.mime }), `ref${i}.${s.mime.split("/")[1] || "png"}`));
      res = await fetch("https://api.openai.com/v1/images/edits", { method: "POST", headers: { authorization: `Bearer ${key}` }, body: form, signal: AbortSignal.timeout(180_000) });
    } else {
      res = await fetch("https://api.openai.com/v1/images/generations", {
        method: "POST",
        headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
        body: JSON.stringify({ model, prompt, size, n: 1 }),
        signal: AbortSignal.timeout(180_000),
      });
    }
    if (res.ok) {
      const j = (await res.json()) as { data?: { b64_json?: string }[] };
      const b64 = j.data?.[0]?.b64_json;
      if (b64) return { ok: true, bytes: Buffer.from(b64, "base64"), mime: "image/png", label: `OpenAI ${model}` };
      last = { ok: false, status: 502, message: "empty image" };
      continue;
    }
    last = { ok: false, status: res.status, message: await upstreamMessage(res) };
    if (res.status === 401 || res.status === 429 || (res.status === 400 && !/model/i.test(last.message))) break;
  }
  return last;
}

async function gemini(key: string, prompt: string, shape: ImageShape, sources: Src[]): Promise<Gen> {
  const aspectRatio = shape === "portrait" ? "9:16" : shape === "landscape" ? "16:9" : "1:1";
  let last: Gen = { ok: false, status: 0, message: "no model" };
  for (const model of GEMINI_MODELS) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "x-goog-api-key": key, "content-type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }, ...sources.map((s) => ({ inline_data: { mime_type: s.mime, data: s.base64 } }))] }],
        generationConfig: { responseModalities: ["IMAGE", "TEXT"], imageConfig: { aspectRatio } },
      }),
      signal: AbortSignal.timeout(180_000),
    });
    if (res.ok) {
      const j = (await res.json()) as { candidates?: { content?: { parts?: { inlineData?: { mimeType?: string; data?: string } }[] } }[] };
      const part = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
      if (part?.inlineData?.data) {
        return { ok: true, bytes: Buffer.from(part.inlineData.data, "base64"), mime: part.inlineData.mimeType || "image/png", label: "Gemini Nano Banana" };
      }
      last = { ok: false, status: 422, message: "Gemini לא החזיר תמונה לבקשה הזאת. נסו לנסח אחרת." };
      continue;
    }
    last = { ok: false, status: res.status, message: await upstreamMessage(res) };
    if (res.status === 400 || res.status === 401 || res.status === 403) break;
  }
  return last;
}

async function xai(key: string, prompt: string): Promise<Gen> {
  let last: Gen = { ok: false, status: 0, message: "no model" };
  for (const model of XAI_MODELS) {
    const res = await fetch("https://api.x.ai/v1/images/generations", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ model, prompt, n: 1, response_format: "b64_json" }),
      signal: AbortSignal.timeout(180_000),
    });
    if (res.ok) {
      const j = (await res.json()) as { data?: { b64_json?: string }[] };
      const b64 = j.data?.[0]?.b64_json;
      if (b64) return { ok: true, bytes: Buffer.from(b64, "base64"), mime: "image/jpeg", label: `Grok ${model}` };
    }
    last = { ok: false, status: res.status, message: res.ok ? "empty image" : await upstreamMessage(res) };
    if (res.status === 401 || res.status === 429) break;
  }
  return last;
}

function failure(engine: string, g: Extract<Gen, { ok: false }>): ImageResult {
  if (g.status === 401 || g.status === 403) return { ok: false, code: "bad_key", message: `${engine} לא מקבל את המפתח השמור. אפשר להחליף אותו בחלון הספקים.` };
  if (g.status === 402 || g.status === 429) {
    return {
      ok: false,
      code: "credits",
      message:
        engine === "Gemini"
          ? "למפתח Gemini אין מכסת תמונות כרגע. מנוי Gemini באפליקציה לא מייצר תמונות באתר: צריך מפתח API עם חיוב, או לחבר את Kolbo / Higgsfield."
          : `אין מספיק קרדיט או מכסה ב-${engine} כרגע.`,
    };
  }
  return { ok: false, code: "failed", message: `${engine}: ${g.message || "יצירת התמונה נכשלה"}` };
}

/**
 * Creates (or, with sources, edits) one image on the user's own keys and stores it.
 * Kolbo / Higgsfield go through their MCP connectors instead, so they are not handled here.
 */
export async function createImage(opts: {
  userId: string;
  prompt: string;
  engine: ImageEngine;
  shape: ImageShape;
  sourceUrls: string[];
}): Promise<ImageResult> {
  const sources = (await Promise.all(opts.sourceUrls.slice(0, 4).map(fetchOwnMedia))).filter((s): s is Src => Boolean(s));
  const want = opts.engine === "kolbo" || opts.engine === "higgsfield" ? "auto" : opts.engine;

  const [oa, gm, xa] = await Promise.all([
    want === "auto" || want === "openai" ? getProviderKey(opts.userId, "openai") : null,
    want === "auto" || want === "gemini" ? getUserKey(opts.userId).then((k) => k?.key ?? null) : null,
    want === "auto" || want === "xai" ? getProviderKey(opts.userId, "xai") : null,
  ]);
  const siteGemini = process.env.GEMINI_API_KEY?.trim() || null;

  const order: { name: string; run: () => Promise<Gen> }[] = [];
  if (oa) order.push({ name: "OpenAI", run: () => openAi(oa, opts.prompt, opts.shape, sources) });
  if (gm) order.push({ name: "Gemini", run: () => gemini(gm, opts.prompt, opts.shape, sources) });
  if (xa && !sources.length) order.push({ name: "xAI", run: () => xai(xa, opts.prompt) });
  if (!order.length && (want === "auto" || want === "gemini") && siteGemini) order.push({ name: "Gemini", run: () => gemini(siteGemini, opts.prompt, opts.shape, sources) });

  if (!order.length) {
    const need = want === "openai" ? "OpenAI" : want === "xai" ? "xAI" : want === "gemini" ? "Gemini" : "OpenAI, Gemini או xAI";
    return { ok: false, code: "need_key", message: `כדי ליצור תמונות צריך לחבר מפתח ${need} בחלון הספקים, או לחבר את Kolbo / Higgsfield במחברים.` };
  }

  let lastFail: ImageResult = { ok: false, code: "failed", message: "יצירת התמונה נכשלה" };
  for (const step of order) {
    const g = await step.run().catch((e: Error) => ({ ok: false, status: 0, message: e.message }) as Gen);
    if (g.ok) {
      const url = await storeMedia(opts.userId, g.bytes, g.mime);
      if (!url) return { ok: false, code: "storage", message: "התמונה נוצרה אבל לא נשמרה. נסו שוב." };
      return { ok: true, url, engine: g.label };
    }
    lastFail = failure(step.name, g);
    if (want !== "auto") break;
  }
  return lastFail;
}
