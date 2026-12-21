import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOsAdmin } from "@/lib/omek/admin-guard";
import { NO_STORE } from "@/lib/omek/auth";
import { refundTaste } from "@/lib/omek/ai/quota";
import { openAiSession } from "@/lib/omek/ai/session";
import { SKILL_ACCESS } from "@/lib/omek/factory/catalog";
import { dnaCard, extractSiteDna, type SiteDna } from "@/lib/omek/factory/site-dna";
import { pickSiteFiles } from "@/lib/omek/factory/site-select";
import { filesFromGithub, filesFromUrl } from "@/lib/omek/factory/site-sources";
import { writeSkillFromSites } from "@/lib/omek/factory/site-writer";
import { checkSafety } from "@/lib/omek/factory/safety";
import { importSkill } from "@/lib/omek/factory/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const source = z.discriminatedUnion("type", [
  z.object({ type: z.literal("github"), repo: z.string().trim().min(3).max(200) }),
  z.object({ type: z.literal("url"), url: z.string().trim().url().max(500) }),
  z.object({
    type: z.literal("files"),
    name: z.string().trim().min(1).max(120),
    files: z.array(z.object({ path: z.string().max(300), content: z.string().max(120_000) })).min(1).max(80),
  }),
]);

const bodySchema = z.object({
  sources: z.array(source).min(1).max(6),
  mode: z.enum(["preview", "write"]),
  focus: z.string().max(600).optional(),
  access: z.enum(SKILL_ACCESS).optional(),
});

function fail(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status, headers: NO_STORE });
}

/**
 * Site → skill. preview: read each source and return its design DNA (no AI).
 * write: the AI writes one skill from all sources and it waits in the review queue.
 */
export async function POST(req: Request) {
  const g = await requireOsAdmin(req);
  if ("error" in g) return g.error;
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("נתונים לא תקינים");
  const { sources, mode, focus, access } = parsed.data;

  const dnas: SiteDna[] = [];
  const errors: { source: string; error: string }[] = [];
  for (const s of sources) {
    const label = s.type === "github" ? s.repo : s.type === "url" ? s.url : s.name;
    try {
      const files = s.type === "github" ? await filesFromGithub(s.repo, req.signal) : s.type === "url" ? await filesFromUrl(s.url, req.signal) : pickSiteFiles(s.files);
      if (!files.length) throw new Error("לא נמצאו קבצי עיצוב במקור הזה");
      const name = s.type === "github" ? s.repo.split("/").pop()! : s.type === "url" ? new URL(s.url).hostname : s.name;
      dnas.push(extractSiteDna(name, files));
    } catch (e) {
      errors.push({ source: label, error: e instanceof Error ? e.message : "שגיאה" });
    }
  }
  const cards = dnas.map(dnaCard);
  if (mode === "preview" || !dnas.length) {
    return NextResponse.json({ cards, errors }, { status: dnas.length ? 200 : 422, headers: NO_STORE });
  }

  const session = await openAiSession(g.user.id, "admin");
  if (!session.ok) return fail(session.message, session.status);
  const written = await writeSkillFromSites(session, dnas, { focus, signal: req.signal });
  if (!written.ok) {
    if (session.source === "taste") await refundTaste(g.user.id);
    const msg =
      written.reason === "too_short"
        ? "ה-AI החזיר סקיל קצר מדי. כדאי לנסות שוב, או להוסיף מקור עם מסמכי עיצוב."
        : written.reason === "quota"
          ? "המכסה של מפתח ה-Gemini נגמרה לעכשיו. נסו שוב בעוד דקה."
          : "ה-AI לא זמין כרגע. נסו שוב בעוד כמה דקות.";
    return NextResponse.json({ cards, errors, error: msg }, { status: 503, headers: NO_STORE });
  }
  const verdict = checkSafety(written.markdown);
  if (!verdict.ok) return NextResponse.json({ cards, errors, error: `הסקיל נחסם: ${verdict.label}` }, { status: 422, headers: NO_STORE });

  const names = dnas.map((d) => d.name).join(" + ");
  const result = await importSkill(
    g.db,
    { fileName: `${names}/SKILL.md`, main: written.markdown, extras: [] },
    {
      userId: g.user.id,
      sourceKind: "factory",
      sourceRef: `${dnas.length > 1 ? "מיזוג" : "אתר"}: ${names}`.slice(0, 300),
      stripContacts: true,
      autoPublish: false,
      access,
      changelog: `נכתב מ-${names} (${written.model})`,
    },
  );
  return NextResponse.json({ cards, errors, result }, { headers: NO_STORE });
}
