import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOsAdmin } from "@/lib/omek/admin-guard";
import { NO_STORE } from "@/lib/omek/auth";
import { SKILL_ACCESS, SKILL_KINDS, SKILL_STATUSES, type ImportResult } from "@/lib/omek/factory/catalog";
import { expandUpload } from "@/lib/omek/factory/ingest";
import { getSkillDetail, importSkill, listAdminSkills, updateSkill } from "@/lib/omek/factory/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MIGRATION_HINT = "צריך להריץ את המיגרציה supabase/migrations/20261221120000_omek_skill_factory.sql";

function fail(message: string, status = 400) {
  const error = /relation .* does not exist|schema cache|omek_skill/i.test(message) ? MIGRATION_HINT : message;
  return NextResponse.json({ error }, { status, headers: NO_STORE });
}

/** GET ?status=&kind=&q= → list. GET ?id=&version= → one skill with its text, versions and building blocks. */
export async function GET(req: Request) {
  const g = await requireOsAdmin(req);
  if ("error" in g) return g.error;
  const u = new URL(req.url);
  try {
    const id = u.searchParams.get("id");
    if (id) {
      if (!z.string().uuid().safeParse(id).success) return fail("מזהה לא תקין");
      const v = Number(u.searchParams.get("version") || "") || undefined;
      const detail = await getSkillDetail(g.db, id, v);
      if (!detail) return fail("הסקיל לא נמצא", 404);
      return NextResponse.json(detail, { headers: NO_STORE });
    }
    const status = z.enum([...SKILL_STATUSES, "all"]).catch("all").parse(u.searchParams.get("status") || "all");
    const kind = z.enum(SKILL_KINDS).optional().catch(undefined).parse(u.searchParams.get("kind") || undefined);
    const skills = await listAdminSkills(g.db, { status, kind, q: u.searchParams.get("q") || undefined });
    const counts = skills.reduce<Record<string, number>>((acc, s) => ((acc[s.status] = (acc[s.status] || 0) + 1), acc), {});
    return NextResponse.json({ skills, counts }, { headers: NO_STORE });
  } catch (e) {
    return fail(e instanceof Error ? e.message : "שגיאה", 500);
  }
}

const importSchema = z.object({
  file: z.object({
    name: z.string().trim().min(1).max(240),
    text: z.string().max(3_000_000).optional(),
    base64: z.string().max(4_000_000).optional(),
  }),
  stripContacts: z.boolean().optional().default(true),
  autoPublish: z.boolean().optional().default(false),
  access: z.enum(SKILL_ACCESS).optional(),
  source: z.enum(["drive", "upload"]).optional().default("upload"),
});

/** Import one uploaded file (.md, .txt, .skill, .zip of a folder, or a .json bundle). */
export async function POST(req: Request) {
  const g = await requireOsAdmin(req);
  if ("error" in g) return g.error;
  const parsed = importSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("הקובץ לא נקלט. הקבצים הנתמכים: .md, .txt, .skill, .zip, .json");
  const { file, stripContacts, autoPublish, access, source } = parsed.data;
  if (!/\.(md|txt|skill|zip|json)$/i.test(file.name)) return fail("סוג קובץ לא נתמך");

  let inputs;
  try {
    inputs = expandUpload(file);
  } catch (e) {
    return fail(`לא הצלחתי לקרוא את ${file.name}: ${e instanceof Error ? e.message : "שגיאה"}`);
  }

  const results: ImportResult[] = [];
  for (const input of inputs.slice(0, 120)) {
    try {
      results.push(
        await importSkill(g.db, input, {
          userId: g.user.id,
          sourceKind: source,
          sourceRef: inputs.length > 1 ? `${file.name} › ${input.fileName}` : file.name,
          stripContacts,
          autoPublish,
          access,
        }),
      );
    } catch (e) {
      const msg = e instanceof Error ? e.message : "שגיאה";
      if (/relation .* does not exist|schema cache/i.test(msg)) return fail(msg, 503);
      results.push({ file: input.fileName, ok: false, error: msg });
    }
  }
  return NextResponse.json({ results }, { headers: NO_STORE });
}

const patchSchema = z
  .object({
    id: z.string().uuid(),
    status: z.enum(SKILL_STATUSES).optional(),
    access: z.enum(SKILL_ACCESS).optional(),
    kind: z.enum(SKILL_KINDS).optional(),
    domain: z.string().trim().max(60).nullable().optional(),
    title: z.string().trim().min(2).max(140).optional(),
    summary: z.string().trim().max(400).optional(),
    tags: z.array(z.string().trim().min(1).max(40)).max(16).optional(),
  })
  .strict();

/** Review actions: publish, send back, archive, change plan, kind or labels. Nothing is ever deleted. */
export async function PATCH(req: Request) {
  const g = await requireOsAdmin(req);
  if ("error" in g) return g.error;
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("נתונים לא תקינים");
  const { id, ...patch } = parsed.data;
  try {
    const skill = await updateSkill(g.db, id, patch, g.user.id);
    if (!skill) return fail("הסקיל לא נמצא", 404);
    return NextResponse.json({ skill }, { headers: NO_STORE });
  } catch (e) {
    return fail(e instanceof Error ? e.message : "שגיאה", 500);
  }
}
