import { z } from "zod";
import { hubError, hubGate, hubJson, readJson } from "@/lib/omek/hub/route";
import { storeMedia } from "@/lib/omek/hub/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({ dataUrl: z.string().max(14_000_000) });
const DATA = /^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=]+)$/;

/** Stores a chat attachment (already resized in the browser) and returns its URL. */
export async function POST(req: Request) {
  const gate = await hubGate(req, "upload", 30);
  if (gate instanceof Response) return gate;
  const parsed = schema.safeParse(await readJson(req));
  const m = parsed.success ? DATA.exec(parsed.data.dataUrl) : null;
  if (!m) return hubError(400, "bad_image", "אפשר לצרף רק תמונות PNG, JPG, WEBP או GIF.");
  const bytes = Buffer.from(m[2], "base64");
  if (bytes.length > 10 * 1024 * 1024) return hubError(413, "too_big", "התמונה גדולה מדי (עד 10MB).");
  const url = await storeMedia(gate.userId, bytes, m[1]);
  return url ? hubJson({ url }) : hubError(500, "store", "השמירה נכשלה. נסו שוב.");
}
