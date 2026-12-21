"use client";

import { useState } from "react";
import { Check, ChevronDown, Copy, PackageCheck, Sparkles } from "lucide-react";
import { authFetch } from "@/lib/auth-fetch";
import { copyPlainText } from "./protected-copy";
import { SkillPackageView } from "./SkillPackageView";
import { TenMeter } from "./TenMeter";

const F = "[font-family:var(--font-heebo),sans-serif]";

/** Tells the /skills page to refresh "my skills" and the monthly count. */
export const SKILLS_CHANGED = "omek-skills-changed";

/** A skill the builder wrote: read it, then save it and get the package. */
export function SkillDraftCard({
  title,
  name,
  body,
  launch,
  done,
  hint,
  onImprove,
}: {
  title: string;
  name: string;
  body: string;
  launch: string;
  done: boolean;
  hint?: string;
  onImprove?: (prompt: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<{ slug: string; remaining: number } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const lines = body.split("\n").length;

  async function save() {
    setSaving(true);
    setErr(null);
    try {
      const res = await authFetch("/api/os/skills", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title, name: name || undefined, skillMd: body, launchPrompt: launch || undefined }),
      });
      const data = (await res.json().catch(() => ({}))) as { slug?: string; message?: string; quota?: { remaining: number } };
      if (!res.ok || !data.slug) setErr(data.message || "השמירה נכשלה. נסו שוב.");
      else {
        setSaved({ slug: data.slug, remaining: data.quota?.remaining ?? 0 });
        window.dispatchEvent(new Event(SKILLS_CHANGED));
      }
    } catch {
      setErr("אין חיבור כרגע. נסו שוב.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={`os-fade relative overflow-hidden rounded-[22px] border border-[#ff7a45]/35 bg-gradient-to-b from-[#1a130e] to-[#0c0a09] shadow-[0_24px_60px_-30px_rgba(255,122,69,0.75),inset_0_1px_0_rgba(255,179,92,0.12)] ${done ? "os-done-pop" : "os-building"}`}>
      <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-[radial-gradient(ellipse_60%_100%_at_85%_0%,rgba(255,122,69,0.22),transparent_70%)]" aria-hidden />
      <div className="relative flex items-center gap-3 border-b border-[#ff7a45]/15 px-4 py-3">
        <span className="os-num size-8 shrink-0 rounded-xl">{done ? <Check className="size-4" /> : <Sparkles className="size-4 animate-pulse" />}</span>
        <div className={`min-w-0 flex-1 ${F}`}>
          <p className="text-[11px] font-semibold text-[#ff9a6c]">{saved ? "נשמר בסקילים שלך" : done ? "סקיל מוכן" : "בונה את הסקיל…"}</p>
          <p className="truncate text-[15px] font-extrabold text-white">{title}</p>
        </div>
        <span className={`shrink-0 text-[11px] text-white/35 ${F}`}>{lines} שורות</span>
      </div>

      {!saved && (
        <div className="relative">
          <pre
            dir="auto"
            className={`whitespace-pre-wrap break-words px-4 py-4 text-[12.5px] leading-[1.75] text-white/70 ${open ? "max-h-[52svh] overflow-auto" : "max-h-[10rem] overflow-hidden"}`}
          >
            {open ? body : body.split("\n").slice(0, 8).join("\n")}
          </pre>
          {!open && <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#0c0a09] to-transparent" aria-hidden />}
        </div>
      )}

      {done && !saved && <TenMeter text={body} hint={`${title}\n${hint ?? ""}`} onImprove={onImprove} />}

      {saved ? (
        <div className="relative border-t border-[#ff7a45]/12 p-4">
          <SkillPackageView slug={saved.slug} />
          <p className={`mt-3 text-[12px] text-white/40 ${F}`}>נשארו לך {saved.remaining} שמירות החודש. הסקיל מחכה גם בלשונית «הסקילים שלי».</p>
        </div>
      ) : (
        <div className="relative space-y-2 border-t border-[#ff7a45]/12 bg-black/25 p-2.5">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!done || saving}
              onClick={() => void save()}
              className={`inline-flex min-h-[44px] min-w-0 flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] px-3 text-[14px] font-extrabold text-[#1a0e08] shadow-[0_10px_26px_-12px_rgba(255,122,69,0.95)] transition hover:brightness-110 disabled:opacity-45 ${F}`}
            >
              <PackageCheck className="size-4" />
              {saving ? "שומר…" : "שמירה וקבלת החבילה"}
            </button>
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/[0.12] bg-white/[0.03] px-3.5 text-[13px] font-semibold text-white/70 transition hover:border-[#ff7a45]/35 hover:text-white ${F}`}
            >
              <ChevronDown className={`size-4 transition ${open ? "rotate-180" : ""}`} />
              {open ? "צמצום" : "הכול"}
            </button>
            <button
              type="button"
              disabled={!done}
              onClick={() =>
                void copyPlainText(body).then((ok) => {
                  if (!ok) return;
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1500);
                })
              }
              className="inline-flex size-11 items-center justify-center rounded-xl border border-white/[0.12] bg-white/[0.03] text-white/60 transition hover:border-[#ff7a45]/35 hover:text-white disabled:opacity-40"
              aria-label="העתקת הסקיל"
              title="העתקת הסקיל"
            >
              {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
            </button>
          </div>
          {err && <p className={`px-1 text-[13px] leading-relaxed text-[#ffd2b8] ${F}`}>{err}</p>}
        </div>
      )}
    </div>
  );
}
