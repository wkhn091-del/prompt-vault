import "server-only";
import { createImage, type ImageShape } from "./images";
import { callTool, listTools, type McpTool } from "./mcp";
import { createReminder, listConnectors, listReminders, storeMedia, updateReminder, updateConnector, type ConnectorRow } from "./store";
import { HUB_AGENTS, type HubEvent, type HubMedia, type ImageEngine } from "./types";

export type ToolSpec = { name: string; description: string; parameters: Record<string, unknown> };

export type ToolContext = {
  userId: string;
  origin: string;
  imageEngine: ImageEngine;
  timezone: string;
  specs: ToolSpec[];
  /** Exposed tool name → connector tool. */
  remote: Map<string, { row: ConnectorRow; tool: McpTool }>;
  connectorNotes: string[];
};

export type ToolRun = { result: string; media: HubMedia[]; label: string; ok: boolean };

const BUILTIN: ToolSpec[] = [
  {
    name: "generate_image",
    description:
      "Create a new image, or edit/restyle existing ones, from a detailed English visual prompt. To edit, pass the image URLs from the conversation in source_images. The image is shown to the user automatically.",
    parameters: {
      type: "object",
      properties: {
        prompt: { type: "string", description: "Detailed visual description in English: subject, composition, lens, light, palette, style. For edits, describe the change." },
        shape: { type: "string", enum: ["square", "portrait", "landscape"] },
        source_images: { type: "array", items: { type: "string" }, description: "Image URLs to edit or use as reference (from the conversation)." },
      },
      required: ["prompt"],
    },
  },
  {
    name: "create_reminder",
    description: "Save a reminder for the user. due_at must be an ISO 8601 date-time with the user's UTC offset.",
    parameters: {
      type: "object",
      properties: { text: { type: "string" }, due_at: { type: "string", description: "e.g. 2026-12-26T09:00:00+02:00" } },
      required: ["text", "due_at"],
    },
  },
  { name: "list_reminders", description: "List the user's open reminders.", parameters: { type: "object", properties: {} } },
  {
    name: "complete_reminder",
    description: "Mark a reminder as done.",
    parameters: { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
  },
];

function exposedName(i: number, tool: string): string {
  return `c${i}_${tool.replace(/[^a-zA-Z0-9_-]/g, "_")}`.slice(0, 64);
}

/** Collects built-in + connector tools for one chat turn. Connectors that fail are reported, not fatal. */
export async function buildToolContext(opts: { userId: string; origin: string; imageEngine: ImageEngine; timezone: string }): Promise<ToolContext> {
  const remote = new Map<string, { row: ConnectorRow; tool: McpTool }>();
  const specs: ToolSpec[] = [...BUILTIN];
  const notes: string[] = [];
  const rows = (await listConnectors(opts.userId).catch(() => [])).filter((r) => r.enabled && r.status === "connected");
  const lists = await Promise.all(
    rows.map((row) =>
      Promise.race([
        listTools(row, opts.origin).then((tools) => ({ row, tools })),
        new Promise<{ row: ConnectorRow; tools: null }>((r) => setTimeout(() => r({ row, tools: null }), 12_000)),
      ]).catch(() => ({ row, tools: null })),
    ),
  );
  lists.forEach(({ row, tools }, i) => {
    if (!tools) {
      notes.push(`${row.name}: not reachable right now`);
      if (row.authType === "oauth") void updateConnector(row.id, { status: "error" }).catch(() => undefined);
      return;
    }
    notes.push(`${row.name}: ${tools.length} tools (prefix c${i}_)`);
    for (const tool of tools.slice(0, 60)) {
      const name = exposedName(i, tool.name);
      remote.set(name, { row, tool });
      specs.push({ name, description: `[${row.name}] ${tool.description}`.slice(0, 1000), parameters: normalizeSchema(tool.inputSchema) });
    }
  });
  if (opts.imageEngine === "kolbo" || opts.imageEngine === "higgsfield") {
    const wanted = opts.imageEngine;
    const has = rows.some((r) => r.name.toLowerCase().includes(wanted));
    // Connected: that service's own tools create the media. Not connected: keep generate_image so the model can say to connect it.
    if (has) specs.splice(specs.findIndex((s) => s.name === "generate_image"), 1);
  }
  return { ...opts, specs, remote, connectorNotes: notes };
}

/** Providers reject some JSON Schema shapes; keep an object schema with properties. */
function normalizeSchema(s: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...s, type: "object" };
  if (!out.properties || typeof out.properties !== "object") out.properties = {};
  delete out.$schema;
  return out;
}

const MEDIA_URL = /https:\/\/[^\s"'<>)\]]+?\.(png|jpe?g|webp|gif|mp4|mov|webm)(\?[^\s"'<>)\]]*)?/gi;

function mediaIn(text: string): HubMedia[] {
  const seen = new Set<string>();
  const out: HubMedia[] = [];
  for (const m of text.matchAll(MEDIA_URL)) {
    const url = m[0];
    if (seen.has(url)) continue;
    seen.add(url);
    out.push({ kind: /\.(mp4|mov|webm)/i.test(m[1]) ? "video" : "image", url });
  }
  return out.slice(0, 8);
}

function str(v: unknown, max = 4000): string {
  return typeof v === "string" ? v.slice(0, max) : "";
}

export function toolLabel(ctx: ToolContext, name: string, args: Record<string, unknown>): string {
  if (name === "generate_image") return Array.isArray(args.source_images) && args.source_images.length ? "עורך תמונה" : "יוצר תמונה";
  if (name === "create_reminder") return `תזכורת: ${str(args.text, 60)}`;
  if (name === "list_reminders") return "בודק תזכורות";
  if (name === "complete_reminder") return "מסמן תזכורת כבוצעה";
  const r = ctx.remote.get(name);
  return r ? `${r.row.name} · ${r.tool.name}` : name;
}

export async function runTool(ctx: ToolContext, name: string, args: Record<string, unknown>): Promise<ToolRun> {
  const label = toolLabel(ctx, name, args);
  try {
    if (name === "generate_image") {
      if (ctx.imageEngine === "kolbo" || ctx.imageEngine === "higgsfield") {
        const label = ctx.imageEngine === "kolbo" ? "Kolbo" : "Higgsfield";
        return { result: `Image failed: ${label} is not connected. Open Connectors and sign in to ${label}, then try again.`, media: [], label, ok: false };
      }
      const shape = (["square", "portrait", "landscape"].includes(str(args.shape)) ? str(args.shape) : "square") as ImageShape;
      const sources = Array.isArray(args.source_images) ? args.source_images.filter((u): u is string => typeof u === "string") : [];
      const r = await createImage({ userId: ctx.userId, prompt: str(args.prompt, 4000), engine: ctx.imageEngine, shape, sourceUrls: sources });
      if (!r.ok) return { result: `Image failed: ${r.message}`, media: [], label, ok: false };
      return { result: `Image created with ${r.engine} and shown to the user: ${r.url}`, media: [{ kind: "image", url: r.url, alt: str(args.prompt, 200) }], label, ok: true };
    }
    if (name === "create_reminder") {
      const due = new Date(str(args.due_at, 60));
      if (Number.isNaN(due.getTime())) return { result: "Invalid due_at; use ISO 8601 with offset.", media: [], label, ok: false };
      const r = await createReminder(ctx.userId, str(args.text, 500), due);
      return r
        ? { result: `Reminder saved (id ${r.id}) for ${due.toLocaleString("he-IL", { timeZone: ctx.timezone })}.`, media: [], label, ok: true }
        : { result: "Could not save the reminder.", media: [], label, ok: false };
    }
    if (name === "list_reminders") {
      const list = await listReminders(ctx.userId);
      return {
        result: list.length ? list.map((r) => `- ${r.id}: ${r.text} @ ${new Date(r.dueAt).toLocaleString("he-IL", { timeZone: ctx.timezone })}`).join("\n") : "No open reminders.",
        media: [],
        label,
        ok: true,
      };
    }
    if (name === "complete_reminder") {
      const ok = await updateReminder(ctx.userId, str(args.id, 80), { done: true });
      return { result: ok ? "Done." : "Reminder not found.", media: [], label, ok };
    }
    const remote = ctx.remote.get(name);
    if (!remote) return { result: `Unknown tool ${name}.`, media: [], label, ok: false };
    const out = await callTool(remote.row, ctx.origin, remote.tool.name, args);
    const media: HubMedia[] = [];
    for (const img of out.images.slice(0, 4)) {
      const url = await storeMedia(ctx.userId, Buffer.from(img.base64, "base64"), img.mime);
      if (url) media.push({ kind: "image", url });
    }
    media.push(...mediaIn(out.text));
    return { result: (out.text || (media.length ? "Media returned and shown to the user." : "OK")).slice(0, 12_000), media, label, ok: !out.isError };
  } catch (e) {
    const msg = String((e as Error)?.message || e).slice(0, 300);
    const remote = ctx.remote.get(name);
    if (remote && /401|unauthor/i.test(msg)) void updateConnector(remote.row.id, { status: "error" }).catch(() => undefined);
    return { result: `Tool error: ${msg}`, media: [], label, ok: false };
  }
}

/** Instructions shared by every engine. */
export function toolsSystemBlock(ctx: ToolContext, now: Date): string {
  const lines = [
    `Current date-time: ${now.toLocaleString("en-GB", { timeZone: ctx.timezone })} (${ctx.timezone}).`,
    "Use tools whenever they help; never claim you created an image, reminder or external action unless a tool result confirms it.",
    "Generated images are already shown to the user, so do not repeat their URLs unless asked.",
  ];
  if (ctx.imageEngine === "kolbo" || ctx.imageEngine === "higgsfield") {
    const connected = ctx.connectorNotes.some((n) => n.toLowerCase().includes(ctx.imageEngine) && n.includes("tools"));
    lines.push(
      connected
        ? `The user prefers ${ctx.imageEngine} for images and video: use that connector's generation/edit tools (they spend the user's credits there).`
        : `The user prefers ${ctx.imageEngine} for images, but it is not connected. Tell them to open Connectors and sign in. Do not pretend an image was created.`,
    );
  }
  if (ctx.connectorNotes.length) lines.push(`Connected services: ${ctx.connectorNotes.join("; ")}.`);
  return lines.join("\n");
}

export function validTimezone(tz: string): string {
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return tz;
  } catch {
    return "Asia/Jerusalem";
  }
}

export function hubSystemPrompt(agentId: string, toolsBlock: string, extra = ""): string {
  const agent = HUB_AGENTS.find((a) => a.id === agentId) ?? HUB_AGENTS[0];
  return [
    "You are Omek AI, an all-in-one assistant inside the Omek studio.",
    agent.prompt,
    "Reply in the user's language (Hebrew by default, right-to-left friendly). Use Markdown: short paragraphs, lists, tables and fenced code blocks when useful.",
    "Before any tool that creates, edits, sends, spends credits, or changes files, say in one sentence what you are about to do. The app will ask the user to approve it. If the user denies it, do not retry that action.",
    extra,
    toolsBlock,
  ]
    .filter(Boolean)
    .join("\n\n");
}

/**
 * Subscription models (Claude Code / Codex / Gemini CLI via the local Bridge) have no native
 * tool calling here, so they request tools with a fenced block that the browser executes.
 */
export function textProtocolBlock(specs: ToolSpec[]): string {
  const list = specs
    .map((s) => {
      const props = Object.keys((s.parameters.properties as Record<string, unknown>) ?? {});
      return `- ${s.name}(${props.join(", ")}): ${s.description.slice(0, 240)}`;
    })
    .join("\n");
  return [
    "TOOLS. To use a tool, reply with ONLY one fenced block and nothing after it:",
    '```tool\n{"name": "<tool name>", "arguments": { ... }}\n```',
    "You will then receive the result as a message starting with TOOL_RESULT, and can continue or call another tool. Never invent tool results.",
    "Available tools:",
    list,
  ].join("\n");
}

export type { HubEvent };
