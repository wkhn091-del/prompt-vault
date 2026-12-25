import { hubError, hubGate, hubJson } from "@/lib/omek/hub/route";
import { deleteChat, getChat } from "@/lib/omek/hub/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f-]{36}$/i;

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const gate = await hubGate(req, "chats", 60);
  if (gate instanceof Response) return gate;
  const { id } = await ctx.params;
  if (!UUID.test(id)) return hubError(400, "bad_id", "מזהה לא תקין");
  const chat = await getChat(gate.userId, id);
  return chat ? hubJson({ chat }) : hubError(404, "not_found", "השיחה לא נמצאה");
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const gate = await hubGate(req, "chats", 60);
  if (gate instanceof Response) return gate;
  const { id } = await ctx.params;
  if (!UUID.test(id)) return hubError(400, "bad_id", "מזהה לא תקין");
  return hubJson({ ok: await deleteChat(gate.userId, id) });
}
