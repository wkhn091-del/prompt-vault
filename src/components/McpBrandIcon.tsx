"use client";

import { useState } from "react";

type IconSpec = {
  src: string;
  /** Monochrome mark — invert to white on dark UI */
  mono?: boolean;
  /** Soft brand wash behind the mark */
  wash?: string;
};

const CLIENT_ICONS: Record<string, IconSpec> = {
  claude: { src: "/brand-icons/claude-color.svg", wash: "rgba(212,165,116,0.18)" },
  "claude-code": { src: "/brand-icons/claude-color.svg", wash: "rgba(212,165,116,0.18)" },
  "claude-desktop": { src: "/brand-icons/claude-color.svg", wash: "rgba(212,165,116,0.18)" },
  gemini: { src: "/brand-icons/gemini-color.svg", wash: "rgba(66,133,244,0.16)" },
  chatgpt: { src: "/brand-icons/openai.svg", mono: true, wash: "rgba(16,163,127,0.16)" },
  codex: { src: "/brand-icons/openai.svg", mono: true, wash: "rgba(56,161,105,0.16)" },
  grok: { src: "/brand-icons/grok.svg", mono: true, wash: "rgba(255,255,255,0.08)" },
  cursor: { src: "/brand-icons/cursor.svg", mono: true, wash: "rgba(124,58,237,0.16)" },
  vscode: {
    src: "/brand-icons/visualstudiocode.svg",
    mono: true,
    wash: "rgba(0,120,212,0.18)",
  },
  windsurf: { src: "/brand-icons/windsurf.svg", mono: true, wash: "rgba(14,165,233,0.16)" },
  jetbrains: { src: "/brand-icons/jetbrains.svg", mono: true, wash: "rgba(219,39,119,0.14)" },
  cline: { src: "/brand-icons/cline.svg", mono: true, wash: "rgba(217,119,6,0.16)" },
  zed: { src: "/brand-icons/zedindustries.svg", mono: true, wash: "rgba(139,92,246,0.16)" },
  goose: { src: "/brand-icons/goose.svg", mono: true, wash: "rgba(234,88,12,0.16)" },
  continue: { src: "/brand-icons/codeium.svg", mono: true, wash: "rgba(34,197,94,0.14)" },
  opencode: { src: "/brand-icons/copilot.svg", mono: true, wash: "rgba(100,116,139,0.16)" },
  antigravity: {
    src: "/brand-icons/googlegemini.svg",
    mono: true,
    wash: "rgba(37,99,235,0.16)",
  },
};

const TOOL_ICONS: Record<string, IconSpec> = {
  "prompt-vault": { src: "/logo-m.svg", wash: "rgba(255,107,181,0.14)" },
  motionsites: { src: "/brand-icons/raycast.svg", mono: true, wash: "rgba(56,229,255,0.12)" },
  figma: { src: "/brand-icons/figma.svg", mono: true, wash: "rgba(242,78,30,0.14)" },
  canva: { src: "/brand-icons/canva.svg", mono: true, wash: "rgba(0,196,204,0.14)" },
  vercel: { src: "/brand-icons/vercel.svg", mono: true, wash: "rgba(255,255,255,0.08)" },
  cloudflare: { src: "/brand-icons/cloudflare.svg", mono: true, wash: "rgba(243,128,32,0.14)" },
  supabase: { src: "/brand-icons/supabase.svg", mono: true, wash: "rgba(62,207,142,0.14)" },
  github: { src: "/brand-icons/github.svg", mono: true, wash: "rgba(255,255,255,0.08)" },
  gitlab: { src: "/brand-icons/gitlab.svg", mono: true, wash: "rgba(252,109,38,0.14)" },
  linear: { src: "/brand-icons/linear.svg", mono: true, wash: "rgba(94,106,210,0.14)" },
  notion: { src: "/brand-icons/notion.svg", mono: true, wash: "rgba(255,255,255,0.08)" },
  atlassian: { src: "/brand-icons/atlassian.svg", mono: true, wash: "rgba(0,82,204,0.14)" },
  asana: { src: "/brand-icons/asana.svg", mono: true, wash: "rgba(243,82,104,0.14)" },
  clickup: { src: "/brand-icons/clickup.svg", mono: true, wash: "rgba(123,104,238,0.14)" },
  stripe: { src: "/brand-icons/stripe.svg", mono: true, wash: "rgba(99,91,255,0.14)" },
  hubspot: { src: "/brand-icons/hubspot.svg", mono: true, wash: "rgba(255,122,89,0.14)" },
  intercom: { src: "/brand-icons/intercom.svg", mono: true, wash: "rgba(27,96,236,0.14)" },
  sentry: { src: "/brand-icons/sentry.svg", mono: true, wash: "rgba(54,36,84,0.35)" },
  drive: { src: "/brand-icons/googledrive.svg", mono: true, wash: "rgba(26,115,232,0.14)" },
  gmail: { src: "/brand-icons/gmail.svg", mono: true, wash: "rgba(234,67,53,0.14)" },
  gcal: { src: "/brand-icons/googlecalendar.svg", mono: true, wash: "rgba(66,133,244,0.14)" },
  gsheets: { src: "/brand-icons/googlesheets.svg", mono: true, wash: "rgba(52,168,83,0.14)" },
  gdocs: { src: "/brand-icons/googledocs.svg", mono: true, wash: "rgba(66,133,244,0.14)" },
  box: { src: "/brand-icons/box.svg", mono: true, wash: "rgba(0,97,229,0.14)" },
  airtable: { src: "/brand-icons/airtable.svg", mono: true, wash: "rgba(252,178,22,0.14)" },
  huggingface: { src: "/brand-icons/huggingface.svg", mono: true, wash: "rgba(255,214,10,0.12)" },
  fal: { src: "/brand-icons/v0.svg", mono: true, wash: "rgba(56,229,255,0.12)" },
  runway: { src: "/brand-icons/meta.svg", mono: true, wash: "rgba(0,100,224,0.14)" },
  exa: { src: "/brand-icons/perplexity.svg", mono: true, wash: "rgba(32,128,141,0.14)" },
  deepwiki: { src: "/brand-icons/notion.svg", mono: true, wash: "rgba(255,255,255,0.08)" },
  "cf-browser": { src: "/brand-icons/cloudflare.svg", mono: true, wash: "rgba(243,128,32,0.14)" },
  "cf-docs": { src: "/brand-icons/cloudflare.svg", mono: true, wash: "rgba(243,128,32,0.14)" },
  hostinger: { src: "/brand-icons/hostinger.svg", mono: true, wash: "rgba(103,61,230,0.14)" },
  buffer: { src: "/brand-icons/buffer.svg", mono: true, wash: "rgba(22,133,255,0.14)" },
};

function LetterFallback({ label }: { label: string }) {
  return (
    <span className="flex size-full items-center justify-center text-[13px] font-bold tracking-tight text-white/85">
      {label.slice(0, 1).toUpperCase()}
    </span>
  );
}

export function McpBrandIcon({
  id,
  label,
  kind,
  size = 36,
}: {
  id: string;
  label: string;
  kind: "client" | "tool";
  size?: number;
}) {
  const spec = (kind === "client" ? CLIENT_ICONS : TOOL_ICONS)[id];
  const [failed, setFailed] = useState(false);

  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[13px] border border-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
      style={{
        width: size,
        height: size,
        background: spec?.wash ?? "rgba(255,255,255,0.06)",
      }}
      aria-hidden
    >
      {spec && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={spec.src}
          alt=""
          width={Math.round(size * 0.62)}
          height={Math.round(size * 0.62)}
          className="object-contain"
          style={
            spec.mono
              ? { filter: "brightness(0) invert(1)", opacity: 0.95 }
              : undefined
          }
          draggable={false}
          onError={() => setFailed(true)}
        />
      ) : (
        <LetterFallback label={label} />
      )}
    </span>
  );
}
