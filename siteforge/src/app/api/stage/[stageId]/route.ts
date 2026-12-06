import { NextResponse } from "next/server";
import { getStage } from "../../../../lib/book";
import { auditLog } from "../../../../lib/audit-log";
import { clientIp, rateLimit } from "../../../../lib/rate-limit";

type Params = { params: Promise<{ stageId: string }> };

export async function GET(req: Request, { params }: Params) {
  const ip = clientIp(req);
  const limited = rateLimit(`sf-stage:${ip}`, 90, 60_000);
  if (!limited.ok) {
    auditLog("rate_limited", { route: "stage.get", ip });
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const { stageId: raw } = await params;
  const stageId = typeof raw === "string" ? raw.trim().slice(0, 80) : "";
  if (!stageId || !/^[a-zA-Z0-9._-]+$/.test(stageId)) {
    auditLog("stage.denied", { reason: "bad_id", ip });
    return NextResponse.json({ error: "Invalid input." }, { status: 400 });
  }

  const doc = getStage(stageId);
  if (!doc) {
    auditLog("stage.denied", { reason: "not_found", stageId, ip });
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const meta = doc.meta;
  auditLog("stage.get", { stageId, ip });
  return NextResponse.json({
    stageId,
    title: String(meta.title ?? stageId),
    track: String(meta.track ?? ""),
    duration: meta.duration_min ? Number(meta.duration_min) : null,
    passScore: meta.pass_score ? Number(meta.pass_score) : 80,
    scriptIds: Array.isArray(meta.script_ids) ? meta.script_ids : [],
    sections: doc.sections,
  });
}
