import { z } from "zod";
import { hubError, hubGate, hubJson, readJson } from "@/lib/omek/hub/route";
import { createReminder, deleteReminder, listReminders, updateReminder } from "@/lib/omek/hub/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const gate = await hubGate(req, "reminders", 60);
  if (gate instanceof Response) return gate;
  const all = new URL(req.url).searchParams.get("all") === "1";
  return hubJson({ reminders: await listReminders(gate.userId, all) });
}

const create = z.object({ text: z.string().trim().min(1).max(500), dueAt: z.string().datetime({ offset: true }) });

export async function POST(req: Request) {
  const gate = await hubGate(req, "reminders", 30);
  if (gate instanceof Response) return gate;
  const parsed = create.safeParse(await readJson(req));
  if (!parsed.success) return hubError(400, "bad_input", "חסר טקסט או זמן תקין");
  const r = await createReminder(gate.userId, parsed.data.text, new Date(parsed.data.dueAt));
  return r ? hubJson({ reminder: r }) : hubError(400, "limit", "לא הצלחנו לשמור (אולי יש יותר מדי תזכורות פתוחות).");
}

const patch = z.object({ id: z.string().uuid(), done: z.boolean().optional(), dueAt: z.string().datetime({ offset: true }).optional() });

export async function PATCH(req: Request) {
  const gate = await hubGate(req, "reminders", 60);
  if (gate instanceof Response) return gate;
  const parsed = patch.safeParse(await readJson(req));
  if (!parsed.success) return hubError(400, "bad_input", "בקשה לא תקינה");
  const ok = await updateReminder(gate.userId, parsed.data.id, { done: parsed.data.done, dueAt: parsed.data.dueAt ? new Date(parsed.data.dueAt) : undefined });
  return ok ? hubJson({ ok }) : hubError(404, "not_found", "התזכורת לא נמצאה");
}

export async function DELETE(req: Request) {
  const gate = await hubGate(req, "reminders", 60);
  if (gate instanceof Response) return gate;
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return hubError(400, "bad_id", "מזהה לא תקין");
  return hubJson({ ok: await deleteReminder(gate.userId, id) });
}
