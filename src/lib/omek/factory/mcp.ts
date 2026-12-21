import "server-only";
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { createServiceClient } from "@/lib/supabase";
import { tierAllows } from "../taxonomy";
import type { AccessTier } from "../types";
import { SKILL_KINDS, SKILL_TOOLS } from "./catalog";
import { buildSkillPackage, licenseeMark } from "./deliver";
import {
  factoryReady,
  importSkill,
  listAdminSkills,
  listPublishedSkills,
  listOwnedSkills,
  listUserSkillSlugs,
  loadSkillForDelivery,
  logSkillEvent,
  searchSkills,
} from "./store";

type ToolResult = { content: { type: "text"; text: string }[]; isError?: boolean };
const json = (value: unknown, isError = false): ToolResult => ({
  content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }],
  ...(isError ? { isError: true } : {}),
});

export type McpCaller = { tier: AccessTier; userId: string | null };

const NOT_READY = { error: "The skill factory is not set up yet on this server." };

/** Daily delivery cap per caller, so the vault can't be scraped through MCP. */
const DAILY_GET_LIMIT: Record<AccessTier, number> = { free: 5, course: 40, pro: 120, admin: 10_000 };

async function deliveredToday(userId: string): Promise<number> {
  const db = createServiceClient();
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count } = await db
    .from("omek_skill_events")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("action", "get_skill")
    .gte("created_at", since);
  return count ?? 0;
}

/**
 * Skill factory MCP tools. Customers search and pull skills laid out for
 * Claude Code or Cursor; the admin (and AIs the admin connects) can submit
 * skills to the review queue and read the queue.
 */
export function registerFactoryTools(server: McpServer, resolveCaller: (ctx: unknown) => Promise<McpCaller>) {
  server.registerTool(
    "search_skills",
    {
      title: "Search Omek OS skills",
      description:
        "Search the Omek OS skill library: professional build skills for sites, apps, games, videos and brands. Returns titles, summaries and whether your plan opens each one. Use get_skill to pull one.",
      inputSchema: z.object({
        query: z.string().max(200).optional().describe("What you want to build, Hebrew or English"),
        kind: z.enum(SKILL_KINDS).optional(),
        domain: z.string().max(60).optional().describe("e.g. clinics, barbershop, restaurants, ecommerce"),
        limit: z.number().int().min(1).max(30).optional().default(12),
      }),
    },
    async (args, ctx) => {
      if (!factoryReady()) return json(NOT_READY, true);
      const { tier } = await resolveCaller(ctx);
      const hits = searchSkills(await listPublishedSkills(), { q: args.query, kind: args.kind, domain: args.domain }).slice(0, args.limit);
      return json({
        tier,
        count: hits.length,
        skills: hits.map((s) => ({
          slug: s.slug,
          title: s.title,
          summary: s.summary,
          kind: s.kind,
          domain: s.domain,
          styles: s.styles,
          version: s.current_version,
          quality: s.quality_score,
          plan: s.access,
          locked: !tierAllows(tier, s.access),
        })),
      });
    },
  );

  server.registerTool(
    "get_skill",
    {
      title: "Get an Omek OS skill",
      description:
        "Pull one skill, laid out for the tool you build with: Claude Code (.claude/skills/<slug>/SKILL.md and its reference files) or Cursor (.cursor/rules/<slug>.mdc). Write every returned file to its path in the project, then follow launchPrompt. Skills your plan doesn't open come back as a short preview.",
      inputSchema: z.object({
        slug: z.string().min(2).max(80),
        tool: z.enum(SKILL_TOOLS).optional().default("claude_code"),
      }),
    },
    async (args, ctx) => {
      if (!factoryReady()) return json(NOT_READY, true);
      const { tier, userId } = await resolveCaller(ctx);
      const db = createServiceClient();
      const found = await loadSkillForDelivery(db, args.slug.toLowerCase(), { allowUnpublished: tier === "admin", userId });
      if (!found) return json({ error: `No published skill named "${args.slug}". Use search_skills first.` }, true);
      const own = Boolean(found.skill.owner_id);
      const open = own || tierAllows(tier, found.skill.access);
      if (open && !own && userId && tier !== "admin") {
        const used = await deliveredToday(userId);
        if (used >= DAILY_GET_LIMIT[tier]) {
          return json({ error: "Daily skill limit reached for your plan. It resets within 24 hours.", tier, limit: DAILY_GET_LIMIT[tier] }, true);
        }
      }
      const pkg = buildSkillPackage({
        slug: found.skill.slug,
        title: found.skill.title,
        summary: found.skill.summary,
        version: found.version,
        skillMd: found.skillMd,
        files: found.files,
        tool: args.tool,
        userId,
        preview: !open,
      });
      if (userId) {
        await logSkillEvent(db, {
          skillId: found.skill.id,
          userId,
          action: "get_skill",
          meta: { tool: args.tool, version: found.version, preview: pkg.preview, mark: licenseeMark(userId) },
        });
      }
      return json({
        tier,
        skill: { slug: pkg.slug, title: found.skill.title, version: pkg.version, kind: found.skill.kind, plan: found.skill.access },
        preview: pkg.preview,
        note: pkg.preview
          ? userId
            ? `This skill opens with the ${found.skill.access} plan on Omek OS. You got a preview.`
            : `This skill opens with the ${found.skill.access} plan. Connect your Omek OS account (sign in or a personal token) to get it in full.`
          : undefined,
        files: pkg.files,
        launchPrompt: pkg.launchPrompt,
        install: pkg.install,
      });
    },
  );

  server.registerTool(
    "list_my_skills",
    {
      title: "My Omek OS skills",
      description: "Skills you built with the Omek OS skill builder, and library skills you pulled before. Pull any of them again with get_skill.",
      inputSchema: z.object({}),
    },
    async (_args, ctx) => {
      if (!factoryReady()) return json(NOT_READY, true);
      const { userId } = await resolveCaller(ctx);
      if (!userId) return json({ error: "Connect your Omek OS account to see your skills." }, true);
      const db = createServiceClient();
      const [built, pulled] = await Promise.all([listOwnedSkills(db, userId), listUserSkillSlugs(db, userId)]);
      return json({
        built: built.map((s) => ({ slug: s.slug, title: s.title, kind: s.kind, createdAt: s.created_at })),
        pulled,
      });
    },
  );

  server.registerTool(
    "submit_skill",
    {
      title: "Submit a skill to the factory (admin)",
      description:
        "Admin only. Send a finished SKILL.md (with optional reference files) to the Omek OS factory. It is checked for safety, keys and contact details, scored, and waits in the review queue until the admin publishes it.",
      inputSchema: z.object({
        name: z.string().min(2).max(120).describe("Short English name, used as the slug"),
        skillMd: z.string().min(200).max(400_000),
        files: z.array(z.object({ path: z.string().min(1).max(200), content: z.string().max(400_000) })).max(30).optional(),
        note: z.string().max(400).optional().describe("What this skill was built from"),
      }),
    },
    async (args, ctx) => {
      if (!factoryReady()) return json(NOT_READY, true);
      const { tier, userId } = await resolveCaller(ctx);
      if (tier !== "admin") return json({ error: "Admin only." }, true);
      const db = createServiceClient();
      const res = await importSkill(
        db,
        { fileName: `${args.name}/SKILL.md`, main: args.skillMd, extras: args.files ?? [] },
        { userId, sourceKind: "ai", sourceRef: args.note ?? "mcp", stripContacts: true, autoPublish: false, changelog: args.note },
      );
      return json(res, !res.ok);
    },
  );

  server.registerTool(
    "factory_queue",
    {
      title: "Skill factory review queue (admin)",
      description: "Admin only. Skills waiting for review, with their quality score and issues.",
      inputSchema: z.object({ limit: z.number().int().min(1).max(100).optional().default(30) }),
    },
    async (args, ctx) => {
      if (!factoryReady()) return json(NOT_READY, true);
      const { tier } = await resolveCaller(ctx);
      if (tier !== "admin") return json({ error: "Admin only." }, true);
      const rows = await listAdminSkills(createServiceClient(), { status: "review", limit: args.limit });
      return json({
        count: rows.length,
        skills: rows.map((r) => ({
          slug: r.slug,
          title: r.title,
          kind: r.kind,
          version: r.current_version,
          quality: r.quality_score,
          issues: "issues" in r.quality_report ? r.quality_report.issues : [],
        })),
      });
    },
  );
}
