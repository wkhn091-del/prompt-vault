import { z } from "zod";
import { hubError, hubGate, hubJson, readJson, requestOrigin } from "@/lib/omek/hub/route";
import { buildToolContext, hubSystemPrompt, runTool, textProtocolBlock, toolsSystemBlock, validTimezone } from "@/lib/omek/hub/tools";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const base = {
  imageEngine: z.enum(["auto", "openai", "gemini", "xai", "kolbo", "higgsfield"]).default("auto"),
  timezone: z.string().max(64).default("Asia/Jerusalem"),
};

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("prepare"), agent: z.string().max(40).default("assistant"), brief: z.string().max(12_000).default(""), ...base }),
  z.object({ action: z.literal("run"), name: z.string().min(1).max(80), args: z.record(z.string(), z.unknown()).default({}), ...base }),
]);

/**
 * Tool access for subscription engines that run in the browser through the local Bridge:
 * "prepare" returns the system prompt with the text tool protocol, "run" executes one tool.
 */
export async function POST(req: Request) {
  const gate = await hubGate(req, "tool", 40);
  if (gate instanceof Response) return gate;
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return hubError(400, "bad_input", "בקשה לא תקינה");
  const body = parsed.data;
  const ctx = await buildToolContext({ userId: gate.userId, origin: requestOrigin(req), imageEngine: body.imageEngine, timezone: validTimezone(body.timezone) });
  if (body.action === "prepare") {
    const system = hubSystemPrompt(body.agent, `${toolsSystemBlock(ctx, new Date())}\n\n${textProtocolBlock(ctx.specs)}`, body.brief);
    return hubJson({ system, tools: ctx.specs.map((s) => s.name) });
  }
  if (!ctx.specs.some((s) => s.name === body.name)) return hubJson({ result: `Unknown tool ${body.name}.`, media: [], label: body.name, ok: false });
  return hubJson(await runTool(ctx, body.name, body.args));
}
