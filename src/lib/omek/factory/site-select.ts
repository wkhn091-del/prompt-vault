/**
 * Picks the files that carry a site's design system out of a repository:
 * the design docs first (tokens, motion map, art direction, brief, copy deck),
 * then global CSS, the page and layout, package.json and the signature
 * sections. Client-safe: the admin screen runs it on a ZIP in the browser.
 */
export type RepoFile = { path: string; content: string };

const SKIP = /(^|\/)(node_modules|\.git|\.next|dist|build|out|coverage|public|assets|static|vendor|\.vercel|\.turbo|playwright-report|test-results|__snapshots__)(\/|$)|(^|\/)(docs\/motion-kit|docs\/audit|docs\/handoff)(\/|$)|(^|\/)\.env|secret|credential|\.pem$|\.key$|package-lock\.json$|pnpm-lock|yarn\.lock|\.min\.(js|css)$|\.map$/i;

const RULES: [RegExp, number][] = [
  [/design[-_ ]?tokens?\.md$/i, 100],
  [/motion[-_ ]?map\.md$/i, 96],
  [/(art[-_ ]?direction|design[-_ ]?directions?|brand[-_ ]?book|style[-_ ]?guide)[^/]*\.md$/i, 92],
  [/(^|\/)PROJECT_BRIEF\.md$/i, 88],
  [/(copy[-_ ]?deck|microcopy[-_ ]?map)\.md$/i, 82],
  [/(^|\/)(src\/)?(app\/)?globals\.css$/i, 80],
  [/tailwind\.config\.(js|ts|mjs|cjs)$/i, 78],
  [/(^|\/)(src\/)?(index|motion|theme|tokens)\.css$/i, 76],
  [/(^|\/)(src\/)?app\/(\[locale\]\/)?page\.(tsx|jsx)$/i, 74],
  [/(^|\/)(src\/)?app\/(\[locale\]\/)?layout\.(tsx|jsx)$/i, 72],
  [/(^|\/)(src\/)?App\.(tsx|jsx)$/i, 70],
  [/(^|\/)package\.json$/i, 66],
  [/(^|\/)index\.html$/i, 64],
  [/^[^/]+\.html$/i, 62],
  [/(3d|three|module[-_ ]?3d|3D_PIPELINE)[^/]*\.md$/i, 60],
  [/components\/(hero|Hero)[^/]*\/[^/]+\.(tsx|jsx)$|components\/[^/]*Hero[^/]*\.(tsx|jsx)$/i, 58],
  [/components\/(sections|site|home|landing)\/[^/]+\.(tsx|jsx)$/i, 52],
  [/(^|\/)(README|ARCHITECTURE)[^/]*\.md$/i, 48],
  [/(^|\/)docs\/(architecture|cro[-_ ]?architecture|psychology)[^/]*\.md$/i, 44],
];

const MAX_FILE = 60_000;
const MAX_TOTAL = 320_000;
const MAX_SECTIONS = 12;

export function pickSiteFiles(all: RepoFile[]): RepoFile[] {
  // Strip the single top folder GitHub puts in a "Download ZIP".
  const tops = new Set(all.map((f) => f.path.split("/")[0]));
  const strip = tops.size === 1 && all.every((f) => f.path.includes("/"));
  const files = all.map((f) => ({ path: strip ? f.path.slice(f.path.indexOf("/") + 1) : f.path, content: f.content }));

  const scored: { f: RepoFile; score: number }[] = [];
  for (const f of files) {
    if (SKIP.test(f.path) || !f.content.trim()) continue;
    const rule = RULES.find(([re]) => re.test(f.path));
    if (!rule) continue;
    // Shallower paths win ties: the real app over a nested example.
    scored.push({ f, score: rule[1] - Math.min(8, f.path.split("/").length) });
  }
  scored.sort((a, b) => b.score - a.score);

  const out: RepoFile[] = [];
  let total = 0;
  let sections = 0;
  for (const { f } of scored) {
    if (/components\//i.test(f.path) && ++sections > MAX_SECTIONS) continue;
    const content = f.content.length > MAX_FILE ? `${f.content.slice(0, MAX_FILE)}\n/* …truncated */` : f.content;
    if (total + content.length > MAX_TOTAL) continue;
    total += content.length;
    out.push({ path: f.path, content });
  }
  return out;
}

/** Paths worth fetching from a repository tree (same rules, before download). */
export function wantPath(path: string): boolean {
  return !SKIP.test(path) && RULES.some(([re]) => re.test(path));
}
