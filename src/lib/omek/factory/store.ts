import "server-only";
import { createHash, randomBytes } from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createServiceClient, hasSupabaseEnv } from "@/lib/supabase";
import type { AdminSkillRow, ImportResult, QualityIssue, SkillAccess, SkillKind, SkillStatus } from "./catalog";
import type { SkillInput } from "./ingest";
import { parseSkill, type SkillFile } from "./parse";
import { scoreSkill } from "./quality";
import { checkSafety, handleContacts, redactSecrets } from "./safety";

export function factoryReady(): boolean {
  return hasSupabaseEnv() && Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export const SKILL_COLUMNS =
  "id, slug, title, summary, kind, domain, styles, tags, access, status, source_kind, source_ref, owner_id, current_version, quality_score, quality_report, created_at, updated_at, published_at";

export async function logSkillEvent(
  db: SupabaseClient,
  ev: { skillId?: string | null; userId?: string | null; action: string; meta?: Record<string, unknown> },
) {
  try {
    await db.from("omek_skill_events").insert({ skill_id: ev.skillId ?? null, user_id: ev.userId ?? null, action: ev.action, meta: ev.meta ?? {} });
  } catch {
    /* audit is best effort */
  }
}

function hashOf(md: string, files: SkillFile[]): string {
  const h = createHash("sha256");
  h.update(md);
  for (const f of [...files].sort((a, b) => a.path.localeCompare(b.path))) h.update(`\n@@${f.path}\n${f.content}`);
  return h.digest("hex");
}

type ImportOpts = {
  userId: string | null;
  sourceKind: "drive" | "upload" | "ai" | "factory" | "user";
  /** Set for a private skill a user saved from the skill builder. */
  ownerId?: string | null;
  sourceRef?: string | null;
  stripContacts: boolean;
  autoPublish: boolean;
  access?: SkillAccess;
  changelog?: string;
};

/** Clean (safety, secrets, contacts) → parse → dedupe → new skill or new version → atoms → audit. */
export async function importSkill(db: SupabaseClient, input: SkillInput, opts: ImportOpts): Promise<ImportResult> {
  const file = input.fileName;
  const joined = [input.main, ...input.extras.map((e) => e.content)].join("\n");
  const verdict = checkSafety(joined);
  if (!verdict.ok) {
    await logSkillEvent(db, { userId: opts.userId, action: "blocked", meta: { file, category: verdict.category, source: opts.sourceKind } });
    return { file, ok: false, error: `נחסם: ${verdict.label}` };
  }

  const issues: QualityIssue[] = [];
  let secrets = 0;
  let emails = 0;
  let phones = 0;
  const clean = (t: string) => {
    const r = redactSecrets(t);
    secrets += r.count;
    const c = handleContacts(r.text, opts.stripContacts);
    emails += c.emails;
    phones += c.phones;
    return c.text;
  };
  const main = clean(input.main);
  const extras = input.extras.map((e) => ({ path: e.path, content: clean(e.content) }));
  if (secrets) issues.push({ level: "warn", code: "secrets_removed", message: `הוסרו ${secrets} מפתחות או טוקנים מהטקסט` });
  if (emails || phones) {
    issues.push(
      opts.stripContacts
        ? { level: "info", code: "contacts_templated", message: `פרטי קשר הוחלפו בתבנית (${emails} מיילים, ${phones} טלפונים)` }
        : { level: "warn", code: "contacts", message: `יש בטקסט ${emails} מיילים ו-${phones} טלפונים` },
    );
  }

  const parsed = parseSkill({ fileName: file, main, extras });
  const contentHash = hashOf(parsed.skillMd, parsed.files);
  const owner = opts.ownerId ?? null;
  const base = (parsed.slug || `skill-${contentHash.slice(0, 8)}`).slice(0, owner ? 62 : 80);
  // Private skills never merge with someone else's: each save gets its own slug.
  const slug = owner ? `${base}-${randomBytes(3).toString("hex")}` : base;
  parsed.slug = slug;
  if (owner) parsed.skillMd = parsed.skillMd.replace(/^(---\s*\nname:\s*).*$/m, `$1${slug}`);
  const quality = scoreSkill(parsed, issues);

  const dup = owner ? { data: null, error: null } : await db
    .from("omek_skill_versions")
    .select("skill_id, version, omek_skills!inner(slug, title, status)")
    .eq("content_hash", contentHash)
    .limit(1)
    .maybeSingle();
  if (dup.data) {
    const s = (dup.data as unknown as { omek_skills: { slug: string; title: string; status: SkillStatus } }).omek_skills;
    return { file, ok: true, duplicate: true, slug: s.slug, title: s.title, status: s.status, version: dup.data.version as number, id: dup.data.skill_id as string };
  }
  if (dup.error) throw new Error(dup.error.message);

  const status: SkillStatus = owner || (opts.autoPublish && quality.score >= 50) ? "published" : "review";
  const now = new Date().toISOString();
  const existing = owner ? { data: null, error: null } : await db.from("omek_skills").select("id, current_version, status").eq("slug", slug).is("owner_id", null).maybeSingle();
  if (existing.error) throw new Error(existing.error.message);

  let skillId: string;
  let version: number;
  if (existing.data) {
    skillId = existing.data.id as string;
    version = (existing.data.current_version as number) + 1;
    const keepPublished = existing.data.status === "published" && status === "published";
    const up = await db
      .from("omek_skills")
      .update({
        title: parsed.title,
        summary: parsed.summary,
        current_version: version,
        quality_score: quality.score,
        quality_report: quality,
        status: keepPublished ? "published" : status,
        updated_at: now,
        ...(status === "published" && existing.data.status !== "published" ? { published_at: now } : {}),
      })
      .eq("id", skillId);
    if (up.error) throw new Error(up.error.message);
  } else {
    version = 1;
    const ins = await db
      .from("omek_skills")
      .insert({
        slug,
        title: parsed.title,
        summary: parsed.summary,
        kind: parsed.kind,
        domain: parsed.domain,
        styles: parsed.styles,
        tags: parsed.tags,
        access: owner ? "free" : (opts.access ?? "pro"),
        status,
        owner_id: owner,
        source_kind: opts.sourceKind,
        source_ref: opts.sourceRef ?? file,
        current_version: 1,
        quality_score: quality.score,
        quality_report: quality,
        submitted_by: opts.userId,
        published_at: status === "published" ? now : null,
      })
      .select("id")
      .single();
    if (ins.error || !ins.data) throw new Error(ins.error?.message || "insert failed");
    skillId = ins.data.id as string;
  }

  const ver = await db.from("omek_skill_versions").insert({
    skill_id: skillId,
    version,
    skill_md: parsed.skillMd,
    files: parsed.files,
    dna: parsed.dna,
    content_hash: contentHash,
    changelog: opts.changelog ?? (version === 1 ? "ייבוא ראשון" : "גרסה חדשה מייבוא"),
    created_by: opts.userId,
  });
  if (ver.error) throw new Error(ver.error.message);

  if (parsed.atoms.length) {
    await db.from("omek_skill_atoms").insert(
      parsed.atoms.map((a) => ({ skill_id: skillId, version, kind: a.kind, title: a.title, body: a.body, tags: a.tags })),
    );
  }
  await logSkillEvent(db, {
    skillId,
    userId: opts.userId,
    action: owner ? "save" : version === 1 ? (opts.sourceKind === "ai" ? "submit" : "import") : "new_version",
    meta: { file, version, score: quality.score, source: opts.sourceKind },
  });
  publishedCache = null;
  return { file, ok: true, slug, id: skillId, title: parsed.title, version, status, score: quality.score, issues: quality.issues };
}

export async function listAdminSkills(
  db: SupabaseClient,
  f: { status?: SkillStatus | "all"; kind?: SkillKind; q?: string; limit?: number },
): Promise<AdminSkillRow[]> {
  let q = db
    .from("omek_skills")
    .select(SKILL_COLUMNS)
    .is("owner_id", null)
    .order("updated_at", { ascending: false })
    .limit(Math.min(f.limit ?? 200, 500));
  if (f.status && f.status !== "all") q = q.eq("status", f.status);
  if (f.kind) q = q.eq("kind", f.kind);
  if (f.q) {
    const term = f.q.replace(/[%,()]/g, " ").trim().slice(0, 80);
    if (term) q = q.or(`title.ilike.%${term}%,slug.ilike.%${term}%,summary.ilike.%${term}%`);
  }
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data || []) as AdminSkillRow[];
}

export async function getSkillDetail(db: SupabaseClient, id: string, versionNo?: number) {
  const s = await db.from("omek_skills").select(SKILL_COLUMNS).eq("id", id).maybeSingle();
  if (s.error) throw new Error(s.error.message);
  if (!s.data) return null;
  const skill = s.data as AdminSkillRow;
  const v = versionNo ?? skill.current_version;
  const [ver, versions, atoms] = await Promise.all([
    db.from("omek_skill_versions").select("version, skill_md, files, dna, changelog, created_at").eq("skill_id", id).eq("version", v).maybeSingle(),
    db.from("omek_skill_versions").select("version, changelog, created_at").eq("skill_id", id).order("version", { ascending: false }).limit(50),
    db.from("omek_skill_atoms").select("kind, title").eq("skill_id", id).eq("version", v).limit(80),
  ]);
  return { skill, version: ver.data, versions: versions.data || [], atoms: atoms.data || [] };
}

export type SkillPatch = Partial<{
  status: SkillStatus;
  access: SkillAccess;
  kind: SkillKind;
  domain: string | null;
  title: string;
  summary: string;
  tags: string[];
  styles: string[];
}>;

export async function updateSkill(db: SupabaseClient, id: string, patch: SkillPatch, userId: string | null) {
  const now = new Date().toISOString();
  const row: Record<string, unknown> = { ...patch, updated_at: now };
  if (patch.status === "published") row.published_at = now;
  const { data, error } = await db.from("omek_skills").update(row).eq("id", id).select(SKILL_COLUMNS).maybeSingle();
  if (error) throw new Error(error.message);
  await logSkillEvent(db, { skillId: id, userId, action: patch.status ? "status" : "edit", meta: patch });
  publishedCache = null;
  return data as AdminSkillRow | null;
}

// ─── Published skills (search / MCP / later the public library) ─────────
export type PublishedSkill = Pick<
  AdminSkillRow,
  "id" | "slug" | "title" | "summary" | "kind" | "domain" | "styles" | "tags" | "access" | "current_version" | "quality_score" | "updated_at"
>;

let publishedCache: { at: number; rows: PublishedSkill[] } | null = null;

export async function listPublishedSkills(): Promise<PublishedSkill[]> {
  if (!factoryReady()) return [];
  if (publishedCache && Date.now() - publishedCache.at < 30_000) return publishedCache.rows;
  try {
    const db = createServiceClient();
    const { data, error } = await db
      .from("omek_skills")
      .select("id, slug, title, summary, kind, domain, styles, tags, access, current_version, quality_score, updated_at")
      .eq("status", "published")
      .is("owner_id", null)
      .order("quality_score", { ascending: false })
      .limit(2000);
    if (error || !data) return [];
    publishedCache = { at: Date.now(), rows: data as PublishedSkill[] };
    return publishedCache.rows;
  } catch {
    return [];
  }
}

export function searchSkills(rows: PublishedSkill[], f: { q?: string; kind?: SkillKind; domain?: string }): PublishedSkill[] {
  const terms = (f.q || "").toLowerCase().split(/\s+/).filter((t) => t.length > 1);
  return rows
    .filter((r) => (!f.kind || r.kind === f.kind) && (!f.domain || r.domain === f.domain))
    .map((r) => {
      const hay = `${r.title} ${r.summary ?? ""} ${r.slug} ${r.tags.join(" ")} ${r.styles.join(" ")} ${r.domain ?? ""}`.toLowerCase();
      const hits = terms.filter((t) => hay.includes(t)).length;
      return { r, rank: (terms.length ? hits * 100 : 0) + r.quality_score };
    })
    .filter((x) => !terms.length || x.rank >= 100)
    .sort((a, b) => b.rank - a.rank)
    .map((x) => x.r);
}

/**
 * A skill ready to hand out: library skills once published (admin sees all),
 * private skills only to their owner.
 */
export async function loadSkillForDelivery(db: SupabaseClient, slug: string, opts: { allowUnpublished: boolean; userId: string | null }) {
  const s = await db.from("omek_skills").select(SKILL_COLUMNS).eq("slug", slug).maybeSingle();
  if (s.error || !s.data) return null;
  const skill = s.data as AdminSkillRow;
  if (skill.owner_id) {
    if (skill.owner_id !== opts.userId) return null;
  } else if (skill.status !== "published" && !opts.allowUnpublished) {
    return null;
  }
  const v = await db
    .from("omek_skill_versions")
    .select("version, skill_md, files")
    .eq("skill_id", skill.id)
    .eq("version", skill.current_version)
    .maybeSingle();
  if (v.error || !v.data) return null;
  return { skill, skillMd: v.data.skill_md as string, files: (v.data.files || []) as SkillFile[], version: v.data.version as number };
}

export async function listUserSkillSlugs(db: SupabaseClient, userId: string): Promise<{ slug: string; title: string; at: string }[]> {
  const { data } = await db
    .from("omek_skill_events")
    .select("created_at, omek_skills!inner(slug, title)")
    .eq("user_id", userId)
    .in("action", ["get_skill", "download"])
    .order("created_at", { ascending: false })
    .limit(200);
  const seen = new Map<string, { slug: string; title: string; at: string }>();
  for (const row of (data || []) as unknown as { created_at: string; omek_skills: { slug: string; title: string } }[]) {
    if (!seen.has(row.omek_skills.slug)) seen.set(row.omek_skills.slug, { ...row.omek_skills, at: row.created_at });
  }
  return Array.from(seen.values());
}

/** Skills a user built and saved with the skill builder, newest first. */
export async function listOwnedSkills(db: SupabaseClient, userId: string) {
  const { data, error } = await db
    .from("omek_skills")
    .select("id, slug, title, summary, kind, domain, current_version, quality_score, created_at")
    .eq("owner_id", userId)
    .neq("status", "archived")
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(error.message);
  return (data || []) as Pick<AdminSkillRow, "id" | "slug" | "title" | "summary" | "kind" | "domain" | "current_version" | "quality_score" | "created_at">[];
}

/** Skills saved from the builder since the start of this calendar month (UTC). */
export async function countMonthlySaves(db: SupabaseClient, userId: string): Promise<number> {
  const now = new Date();
  const since = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
  const { count, error } = await db
    .from("omek_skill_events")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("action", "save")
    .gte("created_at", since);
  if (error) throw new Error(error.message);
  return count ?? 0;
}
