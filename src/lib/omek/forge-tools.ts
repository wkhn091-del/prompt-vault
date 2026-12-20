/** Client-safe forge constants. */
export const FORGE_TOOLS = ["cursor", "claude_code", "antigravity", "video_tool"] as const;
export type ForgeTool = (typeof FORGE_TOOLS)[number];

export const FORGE_TOOL_LABELS: Record<ForgeTool, string> = {
  cursor: "Cursor",
  claude_code: "Claude Code",
  antigravity: "Antigravity",
  video_tool: "כלי וידאו",
};

export type BusinessDetails = {
  name?: string;
  field?: string;
  city?: string;
  phone?: string;
  services?: string[];
  usp?: string;
};
