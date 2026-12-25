import { z } from "zod";
import { hubError, hubGate, hubJson, readJson } from "@/lib/omek/hub/route";
import { listChats, saveChat } from "@/lib/omek/hub/store";
import { HUB_LIMITS } from "@/lib/omek/hub/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const gate = await hubGate(req, "chats", 60);
  if (gate instanceof Response) return gate;
  return hubJson({ chats: await listChats(gate.userId) });
}

const schema = z.object({
  id: z.string().uuid().nullish(),
  agent: z.string().max(40).default("assistant"),
  engine: z.string().max(160).nullish(),
  messages: z.array(z.unknown()).min(1).max(HUB_LIMITS.messagesPerChat),
});

export async function POST(req: Request) {
  const gate = await hubGate(req, "chats", 60);
  if (gate instanceof Response) return gate;
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return hubError(400, "bad_input", "בקשה לא תקינה");
  if (JSON.stringify(parsed.data.messages).length > 2_000_000) return hubError(413, "too_big", "השיחה ארוכה מדי לשמירה. פתחו שיחה חדשה.");
  const saved = await saveChat(gate.userId, {
    id: parsed.data.id ?? null,
    agent: parsed.data.agent,
    engine: parsed.data.engine ?? null,
    messages: parsed.data.messages as never,
  });
  if (!saved) return hubError(404, "not_found", "השיחה לא נמצאה");
  return hubJson({ chat: saved });
}
