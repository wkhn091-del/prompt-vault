import "server-only";
import { isTextPath, type SkillFile } from "./parse";
import { readZip } from "./zip";

export type SkillInput = { fileName: string; main: string; extras: SkillFile[] };

const MIN_STANDALONE = 300;

function dirOf(p: string): string {
  const i = p.lastIndexOf("/");
  return i < 0 ? "" : p.slice(0, i);
}

/**
 * Turn one uploaded file into skill inputs:
 * - .skill / .zip: every folder with a SKILL.md is one skill (with its reference files);
 *   loose .md files (e.g. a Drive folder downloaded as zip) are one skill each.
 * - .json: { skills: [{ name, text }] } bundle.
 * - .md / .txt: one skill.
 */
export function expandUpload(file: { name: string; text?: string; base64?: string }): SkillInput[] {
  const name = file.name.trim();
  const lower = name.toLowerCase();

  if (lower.endsWith(".zip") || lower.endsWith(".skill")) {
    if (!file.base64) throw new Error("missing file content");
    const entries = readZip(Buffer.from(file.base64, "base64"))
      .filter((e) => isTextPath(e.path))
      .map((e) => ({ path: e.path, content: e.data.toString("utf8") }));
    const skillMds = entries.filter((e) => /(^|\/)SKILL\.md$/i.test(e.path));
    const used = new Set<string>();
    const out: SkillInput[] = [];
    for (const s of skillMds) {
      const dir = dirOf(s.path);
      used.add(s.path);
      const extras = entries
        .filter((e) => e !== s && (dir === "" ? !/(^|\/)SKILL\.md$/i.test(e.path) : e.path.startsWith(`${dir}/`)))
        .filter((e) => !skillMds.some((o) => o !== s && dirOf(o.path) !== dir && e.path.startsWith(`${dirOf(o.path)}/`)));
      for (const e of extras) used.add(e.path);
      out.push({
        fileName: dir ? `${dir.split("/").pop()}/SKILL.md` : name.replace(/\.(zip|skill)$/i, ""),
        main: s.content,
        extras: extras.map((e) => ({ path: dir ? e.path.slice(dir.length + 1) : e.path, content: e.content })),
      });
    }
    for (const e of entries) {
      if (used.has(e.path) || !/\.(md|txt)$/i.test(e.path) || e.content.length < MIN_STANDALONE) continue;
      out.push({ fileName: e.path.split("/").pop() || e.path, main: e.content, extras: [] });
    }
    if (!out.length) throw new Error("no skill files found inside the zip");
    return out;
  }

  const text = file.text ?? (file.base64 ? Buffer.from(file.base64, "base64").toString("utf8") : "");
  if (lower.endsWith(".json")) {
    const data = JSON.parse(text) as { skills?: { name: string; text: string }[] } | { name: string; text: string }[];
    const list = Array.isArray(data) ? data : data.skills || [];
    return list
      .filter((s) => s && typeof s.name === "string" && typeof s.text === "string")
      .slice(0, 200)
      .map((s) => ({ fileName: s.name, main: s.text, extras: [] }));
  }
  if (!text.trim()) throw new Error("empty file");
  return [{ fileName: name, main: text, extras: [] }];
}
