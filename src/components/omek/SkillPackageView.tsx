"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Download, FileCode2, Lock, PlugZap } from "lucide-react";
import { authFetch } from "@/lib/auth-fetch";
import { SKILL_TOOL_LABELS, SKILL_TOOLS, type SkillTool } from "@/lib/omek/factory/catalog";
import { makeZip } from "@/lib/omek/factory/zip-write";
import { copyPlainText } from "./protected-copy";

type Pkg = {
  tool: SkillTool;
  slug: string;
  version: number;
  preview: boolean;
  files: { path: string; content: string }[];
  launchPrompt: string;
  install: string[];
  title: string;
  plan: string;
  own: boolean;
  signedIn: boolean;
};

const F = "[font-family:var(--font-heebo),sans-serif]";

/** One skill, laid out for Claude Code or Cursor: files, launch prompt, ZIP, MCP. */
export function SkillPackageView({ slug, compact = false }: { slug: string; compact?: boolean }) {
  const [tool, setTool] = useState<SkillTool>("claude_code");
  const [pkg, setPkg] = useState<Pkg | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const id = window.setTimeout(() => {
      setPkg(null);
      setErr(null);
      void authFetch(`/api/os/skills/package?slug=${encodeURIComponent(slug)}&tool=${tool}`, { cache: "no-store" })
        .then(async (r) => {
          const data = (await r.json().catch(() => ({}))) as Pkg & { message?: string };
          if (!alive) return;
          if (!r.ok) setErr(data.message || "לא הצלחתי לטעון את הסקיל");
          else setPkg(data);
        })
        .catch(() => alive && setErr("אין חיבור כרגע"));
    }, 0);
    return () => {
      alive = false;
      window.clearTimeout(id);
    };
  }, [slug, tool]);

  async function copy(id: string, text: string) {
    if (await copyPlainText(text)) {
      setCopied(id);
      window.setTimeout(() => setCopied(null), 1500);
    }
  }

  function downloadZip() {
    if (!pkg) return;
    const blob = makeZip([...pkg.files, { path: "OMEK-LAUNCH-PROMPT.md", content: pkg.launchPrompt }]);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${pkg.slug}-${pkg.tool === "cursor" ? "cursor" : "claude-code"}.zip`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const mcpUrl = typeof window !== "undefined" ? `${window.location.origin}/api/mcp` : "/api/mcp";

  return (
    <div className="space-y-4" dir="rtl">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-xl border border-white/[0.1] bg-black/40 p-1">
          {SKILL_TOOLS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTool(t)}
              aria-pressed={tool === t}
              className={`h-9 rounded-lg px-3.5 text-[13px] font-bold transition ${F} ${
                tool === t ? "bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] text-[#1a0e08]" : "text-white/55 hover:text-white"
              }`}
            >
              {SKILL_TOOL_LABELS[t]}
            </button>
          ))}
        </div>
        {pkg && !pkg.preview && (
          <button
            type="button"
            onClick={downloadZip}
            className={`inline-flex h-11 items-center gap-2 rounded-xl bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] px-4 text-[13px] font-extrabold text-[#1a0e08] shadow-[0_10px_26px_-12px_rgba(255,122,69,0.95)] transition hover:brightness-110 ${F}`}
          >
            <Download className="size-4" /> הורדת החבילה (ZIP)
          </button>
        )}
      </div>

      {err && <p className={`rounded-xl border border-[#ffb35c]/30 bg-[#ff7a45]/[0.07] px-4 py-3 text-[13px] text-white/80 ${F}`}>{err}</p>}
      {!pkg && !err && <div className="h-40 animate-pulse rounded-2xl bg-white/[0.03]" />}

      {pkg && (
        <>
          {pkg.preview && (
            <div className={`flex items-start gap-3 rounded-2xl border border-[#d4af7a]/30 bg-[#d4af7a]/[0.06] px-4 py-3 text-[13px] leading-relaxed text-[#f0d9a8] ${F}`}>
              <Lock className="mt-0.5 size-4 shrink-0" />
              <span>
                {pkg.signedIn
                  ? "זו תצוגה מקוצרת. הסקיל המלא נפתח במסלול גבוה יותר."
                  : "זו תצוגה מקוצרת. מתחברים כדי לקבל את הסקיל המלא."}{" "}
                <a href={pkg.signedIn ? "/upgrade" : "/login?next=/skills"} className="font-bold underline underline-offset-4">
                  {pkg.signedIn ? "למסלולים" : "להתחברות"}
                </a>
              </span>
            </div>
          )}

          <ol className={`space-y-1.5 text-[13px] leading-relaxed text-white/65 ${F}`}>
            {pkg.install.map((s, i) => (
              <li key={i} className="flex gap-2.5">
                <span className="os-num mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md text-[11px]">{i + 1}</span>
                <span>{s}</span>
              </li>
            ))}
          </ol>

          <div className="space-y-2">
            {pkg.files.map((f) => (
              <div key={f.path} className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-black/30 px-3 py-2">
                <FileCode2 className="size-4 shrink-0 text-[#ff9a6c]" />
                <span dir="ltr" className="min-w-0 flex-1 truncate text-left font-mono text-[12px] text-white/70">
                  {f.path}
                </span>
                <button
                  type="button"
                  onClick={() => void copy(f.path, f.content)}
                  className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-white/[0.12] px-2.5 text-[12px] text-white/70 transition hover:text-white"
                >
                  {copied === f.path ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                  <span className={F}>{copied === f.path ? "הועתק" : "העתקה"}</span>
                </button>
              </div>
            ))}
          </div>

          {!pkg.preview && (
            <div className="rounded-2xl border border-[#ff7a45]/25 bg-gradient-to-b from-[#ff7a45]/[0.08] to-transparent p-3.5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className={`text-[13px] font-extrabold text-white ${F}`}>פרומפט הפתיחה</p>
                <button
                  type="button"
                  onClick={() => void copy("launch", pkg.launchPrompt)}
                  className={`inline-flex h-8 items-center gap-1 rounded-lg bg-white/[0.08] px-3 text-[12px] font-bold text-white transition hover:bg-white/[0.14] ${F}`}
                >
                  {copied === "launch" ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                  {copied === "launch" ? "הועתק" : "העתקה"}
                </button>
              </div>
              <pre dir="auto" className={`max-h-48 overflow-auto whitespace-pre-wrap text-[13px] leading-[1.75] text-white/70 ${F}`}>
                {pkg.launchPrompt}
              </pre>
            </div>
          )}

          {!compact && !pkg.preview && (
            <div className={`flex items-start gap-3 rounded-2xl border border-white/[0.08] bg-black/25 px-4 py-3 text-[13px] leading-relaxed text-white/60 ${F}`}>
              <PlugZap className="mt-0.5 size-4 shrink-0 text-[#ffb35c]" />
              <span>
                אפשר גם בלי להוריד: מחברים את ה-MCP של Omek OS (
                <span dir="ltr" className="font-mono text-[12px] text-white/80">{mcpUrl}</span>) ל-Claude או ל-Cursor, ומבקשים
                {" "}
                <span dir="ltr" className="font-mono text-[12px] text-white/80">get_skill {pkg.slug}</span>. הכלי כותב את הקבצים לבד.{" "}
                <a href="/mcp" className="font-bold text-[#ffb35c] underline underline-offset-4">איך מחברים</a>
              </span>
            </div>
          )}
        </>
      )}
    </div>
  );
}
