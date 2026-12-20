import "server-only";
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { compileBlueprint, FORGE_TOOLS } from "./forge";
import { forViewer, getFullIndex } from "./index";
import { gateToMarkdown, getReadyToSellGate } from "./ready-to-sell";
import { searchIndex } from "./search";
import { canForge, canReadyToSell, forgeIsPreviewOnly } from "./tiers";
import { tierAllows } from "./taxonomy";
import {
  ASSET_KINDS,
  PROJECT_TYPES,
  WORK_STAGES,
  type AccessTier,
} from "./types";

type ToolResult = { content: { type: "text"; text: string }[]; isError?: boolean };

const json = (value: unknown, isError = false): ToolResult => ({
  content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }],
  ...(isError ? { isError: true } : {}),
});

/**
 * Omek OS MCP tools. Each call resolves the caller's tier (OAuth user, personal
 * token or anonymous) through `resolveTier` and respects it.
 */
export function registerOmekTools(server: McpServer, resolveTier: (ctx: unknown) => Promise<AccessTier>) {
  server.registerTool(
    "search_vault_assets",
    {
      title: "Search Omek OS vault",
      description:
        "Unified search across Prompt Vault formats, method scripts, skills, tutorials and business templates. Filter by project type and work stage. Set includeBody=true to get the full copy text of assets your plan unlocks.",
      inputSchema: z.object({
        query: z.string().max(200).optional().describe("Free text, Hebrew or English"),
        projectType: z.enum(PROJECT_TYPES).optional(),
        stage: z.enum(WORK_STAGES).optional(),
        kind: z.enum(ASSET_KINDS).optional(),
        limit: z.number().int().min(1).max(25).optional().default(12),
        includeBody: z.boolean().optional().default(false),
      }),
    },
    async (args, ctx) => {
      const tier = await resolveTier(ctx);
      const all = await getFullIndex();
      const hits = searchIndex(all, {
        q: args.query,
        projectType: args.projectType ?? null,
        stage: args.stage ?? null,
        kind: args.kind ?? null,
      }).slice(0, args.limit);
      return json({
        tier,
        count: hits.length,
        assets: hits.map((e) => {
          const pub = forViewer(e, tier);
          const allowed = tierAllows(tier, e.access);
          return {
            id: pub.id,
            kind: pub.kind,
            title: pub.title,
            summary: pub.summary,
            category: pub.category,
            projectTypes: pub.projectTypes,
            stages: pub.stages,
            access: pub.access,
            locked: pub.locked,
            href: pub.href,
            body: args.includeBody && allowed && e.copyable ? e.body() : undefined,
          };
        }),
        note: tier === "free" ? "Locked assets open with the course / pro plan on SiteForge." : undefined,
      });
    },
  );

  server.registerTool(
    "compile_build_blueprint",
    {
      title: "Compile build blueprint",
      description:
        "Omek OS /forge as a tool: give a project description and target tool, get back the super-prompt, the rules file (CLAUDE.md / .cursorrules / AGENTS.md), the stage roadmap and the ready-to-sell QA gate, built from the 5–8 most relevant vault assets.",
      inputSchema: z.object({
        projectType: z.enum(PROJECT_TYPES),
        description: z.string().min(4).max(600),
        audience: z.string().max(300).optional(),
        style: z.string().max(300).optional(),
        targetTool: z.enum(FORGE_TOOLS).optional().default("claude_code"),
      }),
    },
    async (args, ctx) => {
      const tier = await resolveTier(ctx);
      if (!canForge(tier, args.projectType)) {
        return json(
          { error: "This project type needs the Pro plan (SiteForge).", tier, required: "pro" },
          true,
        );
      }
      const bp = await compileBlueprint(
        { type: args.projectType, description: args.description, audience: args.audience, style: args.style, tool: args.targetTool },
        tier,
        { preview: forgeIsPreviewOnly(tier) },
      );
      return json({
        tier,
        preview: bp.meta.preview,
        rulesFile: bp.tabs.rules,
        superPrompt: bp.tabs.prompt,
        roadmap: bp.tabs.roadmap,
        readyToSell: bp.tabs.qa,
        skillFile: bp.tabs.skill,
        assets: bp.assets.map((a) => ({ id: a.id, title: a.title, category: a.category, locked: a.locked })),
        lessons: bp.videos.map((v) => ({ id: v.id, title: v.title, academyPath: v.academyPath })),
      });
    },
  );

  server.registerTool(
    "run_ready_to_sell_checklist",
    {
      title: "Ready-to-sell checklist",
      description:
        "Returns the SiteForge 'ready to sell' QA gate for a project type (mobile, RTL, speed, forms, SEO, key security — or the game / video / agent equivalents). Critical items are marked ⚠.",
      inputSchema: z.object({
        projectType: z.enum(PROJECT_TYPES),
        format: z.enum(["markdown", "json"]).optional().default("markdown"),
      }),
    },
    async (args, ctx) => {
      const tier = await resolveTier(ctx);
      if (!canReadyToSell(tier)) {
        return json({ error: "The ready-to-sell gate opens with the course plan (SiteForge).", tier, required: "course" }, true);
      }
      const gate = getReadyToSellGate(args.projectType);
      if (args.format === "json") return json(gate);
      return { content: [{ type: "text" as const, text: gateToMarkdown(gate) }] };
    },
  );
}
