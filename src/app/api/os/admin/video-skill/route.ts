import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOsAdmin } from "@/lib/omek/admin-guard";
import { NO_STORE } from "@/lib/omek/auth";
import { refundTaste } from "@/lib/omek/ai/quota";
import { openAiSession } from "@/lib/omek/ai/session";
import { SKILL_ACCESS } from "@/lib/omek/factory/catalog";
import { checkSafety } from "@/lib/omek/factory/safety";
import { importSkill } from "@/lib/omek/factory/store";
import { analyseVideo, normaliseDna, videoCard } from "@/lib/omek/factory/video-dna";
import { deleteGeminiFile, signedVideoUpload, VIDEO_MAX_BYTES, VIDEO_TYPES, videoToGemini, youtubeUrl } from "@/lib/omek/factory/video-sources";
import { writeVideoSkill } from "@/lib/omek/factory/video-writer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const source = z.discriminatedUnion("type", [
  z.object({ type: z.literal("youtube"), url: z.string().trim().max(300) }),
  z.object({ type: z.literal("upload"), path: z.string().trim().min(5).max(300), name: z.string().max(160).optional() }),
]);

const bodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("upload"), name: z.string().trim().min(1).max(160), size: z.number().int().positive(), type: z.string().max(60) }),
  z.object({ action: z.literal("analyse"), source, focus: z.string().max(600).optional() }),
  z.object({
    action: z.literal("write"),
    source,
    dna: z.unknown(),
    focus: z.string().max(600).optional(),
    access: z.enum(SKILL_ACCESS).optional(),
  }),
]);

function fail(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status, headers: NO_STORE });
}

const AI_ERR: Record<string, string> = {
  bad_key: "מפתח ה-Gemini לא תקין.",
  quota: "המכסה של מפתח ה-Gemini נגמרה לעכשיו. נסו שוב בעוד דקה.",
  unreadable: "Gemini לא הצליח לצפות בסרטון. אם זה קישור YouTube, הוא חייב להיות ציבורי.",
  unavailable: "ה-AI לא זמין כרגע. נסו שוב בעוד כמה דקות.",
  too_short: "ה-AI החזיר סקיל קצר מדי. כדאי לנסות שוב.",
};

/**
 * Video → skill (admin). upload: a signed URL for the private bucket.
 * analyse: Gemini watches the video (public YouTube link, or the upload moved
 * to the Files API) and returns its style DNA. write: the AI writes a skill
 * from that DNA and it waits in the review queue.
 */
export async function POST(req: Request) {
  const g = await requireOsAdmin(req);
  if ("error" in g) return g.error;
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("נתונים לא תקינים");
  const body = parsed.data;

  if (body.action === "upload") {
    if (!(VIDEO_TYPES as readonly string[]).includes(body.type)) return fail("אפשר להעלות MP4, MOV או WebM.");
    if (body.size > VIDEO_MAX_BYTES) return fail("הסרטון גדול מדי (עד 500MB).");
    const up = await signedVideoUpload(g.db, g.user.id, body.name);
    if (!up.ok) return fail(up.error, 503);
    return NextResponse.json({ path: up.path, signedUrl: up.signedUrl }, { headers: NO_STORE });
  }

  const src = body.source;
  let label: string;
  if (src.type === "youtube") {
    const url = youtubeUrl(src.url);
    if (!url) return fail("צריך קישור YouTube ציבורי (watch, shorts או youtu.be).");
    src.url = url;
    label = url;
  } else {
    if (!src.path.startsWith(`${g.user.id}/`) || src.path.includes("..")) return fail("נתיב לא תקין", 403);
    label = src.name || src.path.split("/").pop() || "סרטון";
  }

  const session = await openAiSession(g.user.id, "admin");
  if (!session.ok) return fail(session.message, session.status);

  if (body.action === "analyse") {
    let video: { uri: string; mimeType?: string };
    let fileName: string | null = null;
    if (src.type === "youtube") video = { uri: src.url };
    else {
      const moved = await videoToGemini(g.db, session.key, src.path, req.signal);
      if (!moved.ok) {
        if (session.source === "taste") await refundTaste(g.user.id);
        return fail(moved.error, 502);
      }
      video = { uri: moved.file.uri, mimeType: moved.file.mimeType };
      fileName = moved.file.name;
    }
    const res = await analyseVideo({ key: session.key, chain: session.chain, video, focus: body.focus, signal: req.signal });
    if (fileName) await deleteGeminiFile(session.key, fileName);
    if (!res.ok) {
      if (session.source === "taste") await refundTaste(g.user.id);
      return fail(AI_ERR[res.reason] ?? AI_ERR.unavailable, 503);
    }
    return NextResponse.json({ card: videoCard(res.dna), dna: res.dna, model: res.model }, { headers: NO_STORE });
  }

  const dna = normaliseDna(body.dna);
  if (!dna) return fail("קודם מנתחים את הסרטון.");
  const written = await writeVideoSkill(session, dna, { focus: body.focus, signal: req.signal });
  if (!written.ok) {
    if (session.source === "taste") await refundTaste(g.user.id);
    return fail(AI_ERR[written.reason] ?? AI_ERR.unavailable, 503);
  }
  const verdict = checkSafety(written.markdown);
  if (!verdict.ok) return fail(`הסקיל נחסם: ${verdict.label}`, 422);
  const result = await importSkill(
    g.db,
    { fileName: `${dna.title}/SKILL.md`, main: written.markdown, extras: [] },
    {
      userId: g.user.id,
      sourceKind: "factory",
      sourceRef: `סרטון: ${label}`.slice(0, 300),
      stripContacts: true,
      autoPublish: false,
      access: body.access,
      changelog: `נכתב מסרטון (${written.model})`,
    },
  );
  return NextResponse.json({ card: videoCard(dna), result }, { headers: NO_STORE });
}
