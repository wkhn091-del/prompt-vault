import "server-only";
import { lookup } from "dns/promises";
import { isIP } from "net";
import { pickSiteFiles, wantPath, type RepoFile } from "./site-select";

const UA = "OmekOS-SkillFactory/1.0";

/**
 * A GitHub repository (owner/name). Public repos work anonymously; private
 * ones need OMEK_GITHUB_TOKEN (read-only, fine-grained) on the server.
 */
export async function filesFromGithub(repo: string, signal?: AbortSignal): Promise<RepoFile[]> {
  const m = repo.trim().replace(/^https:\/\/github\.com\//i, "").replace(/\.git$/, "").match(/^([\w.-]+)\/([\w.-]+)$/);
  if (!m) throw new Error("כתובת ריפו לא תקינה. הפורמט: owner/name");
  const [, owner, name] = m;
  const token = process.env.OMEK_GITHUB_TOKEN?.trim();
  const headers: Record<string, string> = { "user-agent": UA, accept: "application/vnd.github+json" };
  if (token) headers.authorization = `Bearer ${token}`;

  const tree = await fetch(`https://api.github.com/repos/${owner}/${name}/git/trees/HEAD?recursive=1`, { headers, signal });
  if (tree.status === 404) throw new Error(token ? "הריפו לא נמצא או שאין גישה אליו" : "הריפו לא נמצא. אם הוא פרטי, צריך להגדיר OMEK_GITHUB_TOKEN, או להעלות אותו כ-ZIP");
  if (!tree.ok) throw new Error(`GitHub החזיר ${tree.status}`);
  const data = (await tree.json()) as { tree?: { path: string; type: string; size?: number }[] };
  const paths = (data.tree || [])
    .filter((t) => t.type === "blob" && (t.size ?? 0) < 400_000 && wantPath(t.path))
    .map((t) => t.path)
    .slice(0, 80);

  const out: RepoFile[] = [];
  for (const path of paths) {
    const url = token
      ? `https://api.github.com/repos/${owner}/${name}/contents/${path.split("/").map(encodeURIComponent).join("/")}`
      : `https://raw.githubusercontent.com/${owner}/${name}/HEAD/${path.split("/").map(encodeURIComponent).join("/")}`;
    const r = await fetch(url, { headers: token ? { ...headers, accept: "application/vnd.github.raw" } : { "user-agent": UA }, signal });
    if (r.ok) out.push({ path, content: await r.text() });
  }
  return pickSiteFiles(out);
}

function privateIp(ip: string): boolean {
  if (isIP(ip) === 6) {
    const v = ip.toLowerCase();
    return v === "::1" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80") || v.startsWith("::ffff:") && privateIp(v.slice(7));
  }
  const [a, b] = ip.split(".").map(Number);
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
}

async function safeUrl(raw: string): Promise<URL> {
  const u = new URL(raw);
  if (u.protocol !== "https:") throw new Error("רק כתובות https");
  if (u.username || u.password || u.port) throw new Error("כתובת לא נתמכת");
  const addrs = await lookup(u.hostname, { all: true });
  if (!addrs.length || addrs.some((a) => privateIp(a.address))) throw new Error("כתובת לא נתמכת");
  return u;
}

async function getText(u: URL, signal?: AbortSignal, max = 600_000): Promise<string> {
  const r = await fetch(u, { headers: { "user-agent": UA, accept: "text/html,text/css,*/*;q=0.5" }, redirect: "manual", signal });
  if (r.status >= 300 && r.status < 400) {
    const next = r.headers.get("location");
    if (!next) throw new Error("הפניה לא תקינה");
    return getText(await safeUrl(new URL(next, u).toString()), signal, max);
  }
  if (!r.ok) throw new Error(`האתר החזיר ${r.status}`);
  const text = await r.text();
  return text.slice(0, max);
}

/** A live site: its HTML and up to six same-site stylesheets. Public pages only. */
export async function filesFromUrl(raw: string, signal?: AbortSignal): Promise<RepoFile[]> {
  const u = await safeUrl(raw);
  const html = await getText(u, signal);
  const files: RepoFile[] = [{ path: "index.html", content: html }];
  const hrefs = Array.from(html.matchAll(/<link[^>]+rel=["']?stylesheet["']?[^>]*>/gi))
    .map((m) => m[0].match(/href=["']([^"']+)["']/i)?.[1])
    .filter((h): h is string => Boolean(h))
    .slice(0, 6);
  let i = 0;
  for (const h of hrefs) {
    try {
      const cu = new URL(h, u);
      if (cu.hostname !== u.hostname && !cu.hostname.endsWith(`.${u.hostname}`)) continue;
      files.push({ path: `styles-${++i}.css`, content: await getText(await safeUrl(cu.toString()), signal, 400_000) });
    } catch {
      /* skip a stylesheet that won't load */
    }
  }
  const inline = Array.from(html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)).map((m) => m[1]).join("\n");
  if (inline.trim()) files.push({ path: "inline.css", content: inline.slice(0, 200_000) });
  return files;
}
