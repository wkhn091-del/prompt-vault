import { z } from "zod";
import { tasteLimit } from "@/lib/omek/ai/models";
import { refundTaste, takeTaste } from "@/lib/omek/ai/quota";
import { resolveEngines, runAgent, type AgentResult } from "@/lib/omek/hub/llm";
import { hubError, hubGate, requestOrigin } from "@/lib/omek/hub/route";
import { buildToolContext, hubSystemPrompt, toolsSystemBlock, validTimezone } from "@/lib/omek/hub/tools";
import { HUB_LIMITS, type HubEvent } from "@/lib/omek/hub/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const media = z.object({ kind: z.enum(["image", "video"]), url: z.string().url().max(2000), alt: z.string().max(300).optional() });

const schema = z.object({
  engine: z.string().max(160).default("auto"),
  agent: z.string().max(40).default("assistant"),
  imageEngine: z.enum(["auto", "openai", "gemini", "xai", "kolbo", "higgsfield"]).default("auto"),
  timezone: z.string().max(64).default("Asia/Jerusalem"),
  approve: z.boolean().default(true),
  brief: z.string().max(12_000).default(""),
  toolNotes: z.array(z.object({ name: z.string().max(80), result: z.string().max(12_000) })).max(16).default([]),
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        text: z.string().max(HUB_LIMITS.messageChars * 6),
        images: z.array(z.string().url().max(2000)).max(HUB_LIMITS.imagesPerMessage).optional(),
        media: z.array(media).max(24).optional(),
      }),
    )
    .min(1)
    .max(80),
});

export async function POST(req: Request) {
  const gate = await hubGate(req, "chat", 20);
  if (gate instanceof Response) return gate;
  const { userId, viewer } = gate;

  let parsed;
  try {
    parsed = schema.safeParse(await req.json());
  } catch {
    return hubError(400, "bad_json", "בקשה לא תקינה");
  }
  if (!parsed.success) return hubError(400, "bad_input", "ההודעה ריקה או ארוכה מדי");
  const body = parsed.data;
  const last = body.messages[body.messages.length - 1];
  if (last.role !== "user" || (!last.text.trim() && !last.images?.length)) return hubError(400, "bad_input", "ההודעה ריקה");
  if (last.text.length > HUB_LIMITS.messageChars) return hubError(400, "too_long", "ההודעה ארוכה מדי");

  const engines = await resolveEngines(userId, body.engine);
  if ("error" in engines) return hubError(402, engines.error, engines.message);

  const timezone = validTimezone(body.timezone);
  const ctx = await buildToolContext({ userId, origin: requestOrigin(req), imageEngine: body.imageEngine, timezone });
  const system = hubSystemPrompt(body.agent, toolsSystemBlock(ctx, new Date()), body.brief);
  const messages = body.toolNotes.length
    ? [...body.messages, { role: "user" as const, text: body.toolNotes.map((n) => `TOOL_RESULT (${n.name}):\n${n.result}`).join("\n\n") }]
    : body.messages;
  const enc = new TextEncoder();
  const retryable = new Set(["credits", "model", "bad_key", "busy"]);

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const emit = (e: HubEvent) => {
        try {
          controller.enqueue(enc.encode(`${JSON.stringify(e)}\n`));
        } catch {
          /* client went away */
        }
      };
      let last: { code: string; message: string } | null = null;
      for (const resolved of engines) {
        if (req.signal.aborted) break;
        if (resolved.site) {
          const taste = await takeTaste(userId, tasteLimit(viewer.tier));
          if (!taste.allowed) {
            last = { code: "taste", message: "נגמרה מכסת הטעימה היומית. חברו מפתח Gemini חינמי (או מנוי דרך ה-Bridge) כדי להמשיך בלי הגבלה." };
            continue;
          }
        }
        let result: AgentResult;
        try {
          result = await runAgent({ resolved, system, messages, ctx, emit, signal: req.signal, deferTools: body.approve });
        } catch (e) {
          result = { ok: false, code: "server", message: `שגיאה: ${String((e as Error)?.message || e).slice(0, 200)}`, started: true };
        }
        if (result.ok) {
          last = null;
          break;
        }
        if (resolved.site && !result.started) await refundTaste(userId).catch(() => undefined);
        last = { code: result.code, message: result.message };
        if (result.started || !retryable.has(result.code)) break;
      }
      if (last && !req.signal.aborted) emit({ t: "error", ...last });
      emit({ t: "done" });
      try {
        controller.close();
      } catch {
        /* already closed */
      }
    },
  });

  return new Response(stream, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" },
  });
}
