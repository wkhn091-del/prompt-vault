import { z } from "zod";
import { assertPublicUrl, beginOAuth, listTools } from "@/lib/omek/hub/mcp";
import { hubError, hubGate, hubJson, readJson, requestOrigin } from "@/lib/omek/hub/route";
import { deleteConnector, getConnector, insertConnector, listConnectors, publicConnector, updateConnector, type ConnectorRow } from "@/lib/omek/hub/store";
import { CONNECTOR_PRESETS } from "@/lib/omek/hub/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const gate = await hubGate(req, "connectors", 60);
  if (gate instanceof Response) return gate;
  return hubJson({ connectors: (await listConnectors(gate.userId)).map(publicConnector) });
}

/** Connects (OAuth → returns authUrl) or lists tools right away (header / open servers). */
async function activate(row: ConnectorRow, origin: string): Promise<{ authUrl?: string; error?: string }> {
  try {
    if (row.authType === "oauth") {
      const authUrl = await beginOAuth(row, origin);
      if (authUrl) return { authUrl };
    }
    await listTools(row, origin, true);
    return {};
  } catch (e) {
    await updateConnector(row.id, { status: "error" });
    const msg = String((e as Error)?.message || e);
    if (/private|https/i.test(msg)) return { error: "אפשר לחבר רק כתובות HTTPS ציבוריות." };
    if (/401|unauthor/i.test(msg)) return { error: "השרת דורש התחברות. נסו לחבר עם OAuth או עם כותרת מפתח." };
    return { error: `לא הצלחנו להתחבר לשרת: ${msg.slice(0, 160)}` };
  }
}

const add = z.object({
  preset: z.string().max(40).optional(),
  name: z.string().trim().min(1).max(60).optional(),
  url: z.string().url().max(500).optional(),
  auth: z.enum(["oauth", "header", "none"]).optional(),
  headerName: z.string().trim().regex(/^[A-Za-z0-9-]{1,60}$/).optional(),
  headerValue: z.string().trim().min(1).max(4000).optional(),
});

export async function POST(req: Request) {
  const gate = await hubGate(req, "connectors", 12);
  if (gate instanceof Response) return gate;
  const parsed = add.safeParse(await readJson(req));
  if (!parsed.success) return hubError(400, "bad_input", "פרטי החיבור לא תקינים");
  const b = parsed.data;
  const preset = b.preset ? CONNECTOR_PRESETS.find((p) => p.id === b.preset) : null;
  const url = preset?.url ?? b.url;
  const name = preset?.name ?? b.name ?? (url ? new URL(url).hostname : "");
  const authType = preset ? preset.auth : (b.auth ?? "oauth");
  if (!url || !name) return hubError(400, "bad_input", "צריך כתובת MCP");
  try {
    await assertPublicUrl(url);
  } catch {
    return hubError(400, "bad_url", "אפשר לחבר רק כתובות HTTPS ציבוריות.");
  }
  if (authType === "header" && (!b.headerName || !b.headerValue)) return hubError(400, "bad_input", "חסר שם כותרת או ערך מפתח");

  const existing = (await listConnectors(gate.userId)).find((c) => c.url === url);
  const row =
    existing ??
    (await insertConnector(gate.userId, {
      name,
      url,
      authType,
      headerName: authType === "header" ? b.headerName! : null,
      secret: authType === "header" ? { header: b.headerValue } : {},
    }));
  if (!row) return hubError(400, "limit", "הגעתם למקסימום 30 חיבורים.");
  if (existing && authType === "header" && b.headerValue) {
    row.secret = { ...row.secret, header: b.headerValue };
    await updateConnector(row.id, { secret: row.secret });
  }
  const out = await activate(row, requestOrigin(req));
  const fresh = await getConnector(gate.userId, row.id);
  return hubJson({ connector: fresh ? publicConnector(fresh) : publicConnector(row), ...out });
}

const patch = z.object({ id: z.string().uuid(), enabled: z.boolean().optional(), reconnect: z.boolean().optional() });

export async function PATCH(req: Request) {
  const gate = await hubGate(req, "connectors", 30);
  if (gate instanceof Response) return gate;
  const parsed = patch.safeParse(await readJson(req));
  if (!parsed.success) return hubError(400, "bad_input", "בקשה לא תקינה");
  const row = await getConnector(gate.userId, parsed.data.id);
  if (!row) return hubError(404, "not_found", "החיבור לא נמצא");
  if (typeof parsed.data.enabled === "boolean") await updateConnector(row.id, { enabled: parsed.data.enabled });
  const out = parsed.data.reconnect ? await activate(row, requestOrigin(req)) : {};
  const fresh = await getConnector(gate.userId, row.id);
  return hubJson({ connector: publicConnector(fresh ?? row), ...out });
}

export async function DELETE(req: Request) {
  const gate = await hubGate(req, "connectors", 30);
  if (gate instanceof Response) return gate;
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return hubError(400, "bad_id", "מזהה לא תקין");
  return hubJson({ ok: await deleteConnector(gate.userId, id) });
}
