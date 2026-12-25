/**
 * The war room ("חדר המלחמה"): four agents talk in turns and leave one working
 * deliverable. Shared by the page (bridge + manual modes build prompts in the
 * browser) and /api/os/council (cloud mode builds them on the server).
 */

export type CouncilAgentId = "architect" | "critic" | "creative" | "director";
export type DeliverableId = "site" | "video" | "app" | "campaign";

export type CouncilEntry = {
  id: string;
  agent: CouncilAgentId;
  /** Source id the turn ran on (bridge:…, cloud model id, manual:…). */
  model: string;
  modelLabel: string;
  text: string;
  round: number;
  replyTo: CouncilAgentId | null;
  status: "streaming" | "done" | "error" | "manual" | "stopped";
  error?: string;
};

export const COUNCIL_AGENTS: {
  id: CouncilAgentId;
  name: string;
  role: string;
  /** Default family the picker looks for first. */
  prefers: ("claude" | "openai" | "xai" | "gemini")[];
}[] = [
  { id: "architect", name: "האדריכל", role: "מפרק את המשימה וכותב את הטיוטה הראשונה", prefers: ["claude", "openai", "gemini"] },
  { id: "critic", name: "המבקר", role: "תוקף חולשות ומציע תיקונים חדים", prefers: ["openai", "xai", "claude", "gemini"] },
  { id: "creative", name: "הקריאייטיב והמדיה", role: "קופי, ויזואל, זווית שיווקית ותנועה", prefers: ["gemini", "claude", "openai"] },
  { id: "director", name: "הבמאי", role: "מאחד הכול לתוצר סופי ועובד", prefers: ["claude", "openai", "gemini"] },
];

export function agentById(id: CouncilAgentId) {
  return COUNCIL_AGENTS.find((a) => a.id === id)!;
}

export const DELIVERABLES: { id: DeliverableId; label: string; hint: string; example: string }[] = [
  {
    id: "site",
    label: "אתר / דף נחיתה",
    hint: "HTML עצמאי עם תצוגה חיה",
    example: "דף נחיתה לקליניקה לאסתטיקה בתל אביב: טיפולי פנים, המלצות, וטופס לקביעת ייעוץ",
  },
  {
    id: "video",
    label: "סרטון",
    hint: "תסריט, סטוריבורד וקוד Remotion",
    example: "רילס של 20 שניות לקליניקה לאסתטיקה: הוק חזק, לפני/אחרי, וקריאה לקבוע ייעוץ",
  },
  {
    id: "app",
    label: "אפליקציה / קוד",
    hint: "מבנה, קבצים וקוד שרץ",
    example: "אפליקציית ווב לניהול תורים לקליניקה: יומן, תזכורות ודשבורד לבעלת העסק",
  },
  {
    id: "campaign",
    label: "קמפיין ותוכן",
    hint: "רעיון מרכזי, מודעות ולוח תוכן",
    example: "קמפיין השקה לקליניקה לאסתטיקה: אינסטגרם, פייסבוק, גוגל ווואטסאפ לשבועיים",
  },
];

export function deliverableById(id: DeliverableId) {
  return DELIVERABLES.find((d) => d.id === id)!;
}

/** Turn order: the first round opens with the architect; later rounds review the director's last version. */
export function roundOrder(round: number): CouncilAgentId[] {
  return round === 1 ? ["architect", "critic", "creative", "director"] : ["critic", "creative", "director"];
}

export function replyTarget(agent: CouncilAgentId, round: number): CouncilAgentId | null {
  if (agent === "architect") return null;
  if (agent === "critic") return round === 1 ? "architect" : "director";
  if (agent === "creative") return "critic";
  return "creative";
}

const FORMAT: Record<DeliverableId, string> = {
  site: [
    "The deliverable is ONE complete, self-contained HTML document inside a single ```html fence.",
    '- Start with <!doctype html> and <html lang="he" dir="rtl">. All CSS in one <style>, any JS inline at the end of <body>.',
    "- Mobile-first and responsive (looks great at 375px and 1440px). Real Hebrew copy, never lorem ipsum.",
    "- Fonts: Google Fonts only (Heebo, Assistant, Rubik or Frank Ruhl Libre). No other external CSS or JS, except an optional library from cdn.jsdelivr.net.",
    "- Images: CSS gradients, inline SVG, or https://picsum.photos/seed/<word>/<w>/<h>. Never invent other image URLs.",
    "- A premium, specific look: a real palette, typographic scale, generous spacing, subtle motion. No generic AI purple gradients, no emoji as icons.",
    "- Forms show a clear success state in place (no backend).",
  ].join("\n"),
  video: [
    "The deliverable has exactly three parts, in this order:",
    "1. A heading `## תסריט וסטוריבורד` with every scene: seconds, what we see, on-screen text, voice-over, camera/motion.",
    "2. A ```tsx fence with a Remotion component: `export default function Video()` plus `export const durationInFrames = <total frames>`, imports only from \"remotion\" (AbsoluteFill, Sequence, useCurrentFrame, useVideoConfig, interpolate, spring, Easing) and \"react\". 1080x1920, 30fps, no external assets, Hebrew text with direction rtl. This component IS the video people will watch: real motion design (animated type, layered shapes and gradients, transitions between scenes, a clear brand palette), never static title cards.",
    '3. A ```json fence: {"fps":30,"width":1080,"height":1920,"scenes":[{"text":"…","sub":"…","seconds":3,"bg":"#111111","fg":"#ffffff"}]} — the same scenes, for a quick local render. Colors are 6-digit hex.',
  ].join("\n"),
  app: [
    "The deliverable is a runnable project in Markdown:",
    "- A short architecture summary and the file tree.",
    "- Every file in its own fenced block, preceded by a line `### path/to/file`. Complete files, no `...` placeholders.",
    "- A final `### README.md` block with install and run steps.",
    "- Validate input, handle loading and error states, keep secrets in environment variables.",
  ].join("\n"),
  campaign: [
    "The deliverable is a complete campaign in Markdown:",
    "- The big idea in one sentence, audiences, and the offer.",
    "- 3 hooks, then ad copy per channel (Instagram, Facebook, Google Search, WhatsApp) with 2 variants each.",
    "- A 14-day content calendar as a Markdown table, one email, and the KPIs to watch.",
  ].join("\n"),
};

const BASE = [
  "You are one member of a four-agent build team in Omek OS's war room. The team works in turns on one shared task and leaves a single working deliverable.",
  "Write in Hebrew (code, identifiers and technical names stay in English). Be concrete, never generic. Do not repeat what others said; build on it.",
  "Never invent facts about the client (prices, awards, testimonials as fact). Leave [brackets] for details to fill in.",
].join("\n");

const ROLE: Record<CouncilAgentId, string> = {
  architect: [
    "Your role: THE ARCHITECT. You open the session.",
    "1. In up to 8 bullets: the goal, the audience, the structure and the key decisions.",
    "2. Then a complete first draft of the deliverable in the exact format below. It must already work.",
  ].join("\n"),
  critic: [
    "Your role: THE CRITIC. You review the latest version on the table (the architect's draft, or the director's last final).",
    "Attack it: weak structure, unclear value, bugs, broken mobile, accessibility, conversion leaks, missing states, anything generic.",
    "Output a numbered list ordered by severity. For each: the problem in one line, then the exact fix (code or copy to replace). Up to 10 items.",
    "End with `3 התיקונים הכי חשובים:` and three short lines. Do NOT rewrite the whole deliverable.",
  ].join("\n"),
  creative: [
    "Your role: CREATIVE & MEDIA. You read the draft and the critique.",
    "Sharpen the copy (headline, sub, calls to action: before → after), the visual direction (palette in hex, type, imagery, motion) and the marketing angle.",
    "For video: hook, pacing, transitions and on-screen text. Give concrete replacements and small snippets, not the whole deliverable. Up to ~450 words plus snippets.",
  ].join("\n"),
  director: [
    "Your role: THE DIRECTOR (synthesizer). You close the round.",
    "Merge the draft, every valid critique fix and the creative improvements into ONE final, complete, working deliverable. Decide; do not ask questions.",
    "First, up to 6 short bullets under `החלטות:` (what changed and why). Then the full deliverable in the exact format below — complete, never partial, never `...`.",
  ].join("\n"),
};

const FULL_KEEP = 45_000;
const OLD_SNIPPET = 1_400;

/** The newest turns stay whole; older ones shrink so the prompt stays small. */
function transcript(entries: Pick<CouncilEntry, "agent" | "modelLabel" | "text" | "round">[]): string {
  let used = 0;
  const out: string[] = [];
  for (let i = entries.length - 1; i >= 0; i--) {
    const e = entries[i];
    const text = e.text.trim();
    if (!text) continue;
    const whole = used + text.length <= FULL_KEEP;
    const body = whole ? text : `${text.slice(0, OLD_SNIPPET)}\n…(קוצר)`;
    used += body.length;
    out.unshift(`[${agentById(e.agent).name} · סבב ${e.round}${e.modelLabel ? ` · ${e.modelLabel}` : ""}]\n${body}`);
  }
  return out.join("\n\n---\n\n");
}

/** One turn as a system prompt and a single user message. */
export function buildCouncilTurn(opts: {
  agent: CouncilAgentId;
  deliverable: DeliverableId;
  task: string;
  entries: Pick<CouncilEntry, "agent" | "modelLabel" | "text" | "round">[];
  round: number;
  note?: string | null;
}): { system: string; user: string } {
  const d = deliverableById(opts.deliverable);
  const system = [BASE, "", ROLE[opts.agent], "", `Deliverable type: ${d.label}.`, FORMAT[opts.deliverable]].join("\n");
  const parts = [`# המשימה\n${opts.task.trim()}`, `# סוג התוצר\n${d.label}`];
  if (opts.note?.trim()) parts.push(`# הערה מהמשתמש לסבב ${opts.round}\n${opts.note.trim()}`);
  const t = transcript(opts.entries);
  parts.push(`# הדיון עד עכשיו\n${t || "(עדיין אין. אתה פותח.)"}`);
  const a = agentById(opts.agent);
  parts.push(`# התור שלך: ${a.name} (סבב ${opts.round})\nענה עכשיו לפי התפקיד שלך בלבד.`);
  return { system, user: parts.join("\n\n") };
}

/** System + user in one paste, for the user's own Claude / ChatGPT / Gemini chat. */
export function manualPackage(turn: { system: string; user: string }): string {
  return [
    "Follow the instructions below exactly and answer only as the role described. Keep every fence and heading format exactly as defined, so the answer can be pasted back.",
    "",
    "=== INSTRUCTIONS ===",
    turn.system,
    "",
    "=== TASK AND DISCUSSION ===",
    turn.user,
  ].join("\n");
}

/* ---------- deliverable extraction ---------- */

const FENCE = /```([\w-]*)[^\n]*\n([\s\S]*?)```/g;

export function fences(text: string): { lang: string; body: string }[] {
  const out: { lang: string; body: string }[] = [];
  for (const m of text.matchAll(FENCE)) out.push({ lang: m[1].toLowerCase(), body: m[2] });
  return out;
}

export function extractHtml(text: string): string | null {
  const block = [...fences(text)].reverse().find((f) => f.lang === "html" || /^\s*<!doctype html/i.test(f.body));
  if (block && /<html[\s>]/i.test(block.body)) return block.body.trim();
  const raw = text.match(/<!doctype html[\s\S]*<\/html>/i);
  return raw ? raw[0] : null;
}

export function extractRemotion(text: string): string | null {
  const block = [...fences(text)].reverse().find((f) => ["tsx", "jsx", "ts", "typescript"].includes(f.lang) && /remotion/.test(f.body));
  return block ? block.body.trim() : null;
}

export type VideoScene = { text: string; sub?: string; seconds: number; bg: string; fg: string };
export type VideoSpec = { fps: number; width: number; height: number; scenes: VideoScene[] };

const HEX = /^#[0-9a-fA-F]{6}$/;

export function extractScenes(text: string): VideoSpec | null {
  for (const f of [...fences(text)].reverse()) {
    if (f.lang !== "json" && !/^\s*\{/.test(f.body)) continue;
    try {
      const raw = JSON.parse(f.body) as Partial<VideoSpec>;
      if (!Array.isArray(raw.scenes) || !raw.scenes.length) continue;
      const scenes = raw.scenes
        .slice(0, 20)
        .map((s) => ({
          text: String(s?.text ?? "").slice(0, 140),
          sub: s?.sub ? String(s.sub).slice(0, 140) : undefined,
          seconds: Math.min(10, Math.max(1, Number(s?.seconds) || 3)),
          bg: HEX.test(String(s?.bg)) ? String(s.bg) : "#111111",
          fg: HEX.test(String(s?.fg)) ? String(s.fg) : "#ffffff",
        }))
        .filter((s) => s.text.trim());
      if (!scenes.length) continue;
      return {
        fps: [24, 25, 30, 60].includes(Number(raw.fps)) ? Number(raw.fps) : 30,
        width: Math.min(1920, Math.max(360, Number(raw.width) || 1080)),
        height: Math.min(1920, Math.max(360, Number(raw.height) || 1920)),
        scenes,
      };
    } catch {
      /* not this block */
    }
  }
  return null;
}

/** The storyboard part of a video answer: everything before the first code fence. */
export function extractStoryboard(text: string): string {
  const i = text.indexOf("```");
  return (i >= 0 ? text.slice(0, i) : text).trim();
}

/** The latest finished deliverable: the director's when there is one, else the architect's draft. */
export function latestDeliverable(entries: CouncilEntry[], deliverable?: DeliverableId): { entry: CouncilEntry; final: boolean } | null {
  const done = entries.filter((e) => e.status === "done" && e.text.trim());
  const hasArtifact = (e: CouncilEntry) =>
    deliverable === "site" ? Boolean(extractHtml(e.text)) : deliverable === "video" ? Boolean(extractScenes(e.text) || extractRemotion(e.text)) : true;
  const directors = [...done].reverse().filter((e) => e.agent === "director");
  const director = directors.find(hasArtifact) ?? directors[0];
  if (director) return { entry: director, final: true };
  const architect = [...done].reverse().find((e) => e.agent === "architect");
  return architect ? { entry: architect, final: false } : null;
}
