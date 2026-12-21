"use client";

import { useRef, useState } from "react";
import { FileArchive, GitBranch as Github, Globe, Plus, Sparkles, Wand2, X } from "lucide-react";
import { authFetch } from "@/lib/auth-fetch";
import type { ImportResult } from "@/lib/omek/factory/catalog";
import { pickSiteFiles, type RepoFile } from "@/lib/omek/factory/site-select";
import { readRepoZip } from "@/lib/omek/factory/zip-read-client";

type Say = (m: string, t?: "ok" | "warn") => void;
type Source = { type: "github"; repo: string } | { type: "url"; url: string } | { type: "files"; name: string; files: RepoFile[] };
type Card = { name: string; stack: string[]; colors: string[]; fonts: string[]; easings: string[]; sections: string[]; rtl: boolean; docs: string[]; vars: number };

const F = "[font-family:var(--font-heebo),sans-serif]";
const input = `w-full rounded-xl border border-[#ff7a45]/20 bg-black/55 px-3.5 py-2.5 text-[16px] text-white outline-none transition placeholder:text-white/25 focus:border-[#ff7a45]/50 sm:text-[14px] ${F}`;
const btn = `inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] px-4 text-[13px] font-bold text-[#1a0e08] shadow-[0_8px_24px_-12px_rgba(255,122,69,0.85)] transition hover:brightness-110 disabled:opacity-50 ${F}`;
const ghost = `inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/[0.14] px-4 text-[13px] font-semibold text-white/75 transition hover:border-[#ff7a45]/40 hover:text-white disabled:opacity-40 ${F}`;

function label(s: Source): string {
  return s.type === "github" ? s.repo : s.type === "url" ? s.url.replace(/^https:\/\//, "") : `${s.name} (${s.files.length} קבצים)`;
}

/** /admin/vault › מפעל › מאתר לסקיל: one site, or several merged, into one skill. */
export function SiteToSkillCard({ say, onDone }: { say: Say; onDone: () => void }) {
  const [kind, setKind] = useState<"github" | "url">("github");
  const [value, setValue] = useState("");
  const [sources, setSources] = useState<Source[]>([]);
  const [focus, setFocus] = useState("");
  const [cards, setCards] = useState<Card[] | null>(null);
  const [errors, setErrors] = useState<{ source: string; error: string }[]>([]);
  const [busy, setBusy] = useState<"preview" | "write" | "zip" | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const zipRef = useRef<HTMLInputElement>(null);

  function add() {
    const v = value.trim();
    if (!v || sources.length >= 6) return;
    if (kind === "url" && !/^https:\/\//i.test(v)) return say("קישור לאתר צריך להתחיל ב-https://", "warn");
    setSources([...sources, kind === "github" ? { type: "github", repo: v } : { type: "url", url: v }]);
    setValue("");
    setCards(null);
  }

  async function addZip(file: File) {
    setBusy("zip");
    try {
      const files = pickSiteFiles(await readRepoZip(file));
      if (!files.length) say("לא מצאתי ב-ZIP קבצי עיצוב (CSS, מסמכי אפיון או עמוד הבית)", "warn");
      else {
        setSources((s): Source[] => [...s, { type: "files" as const, name: file.name.replace(/\.zip$/i, "").replace(/-(main|master)$/i, ""), files }].slice(0, 6));
        setCards(null);
      }
    } catch {
      say("לא הצלחתי לקרוא את ה-ZIP", "warn");
    } finally {
      setBusy(null);
    }
  }

  async function run(mode: "preview" | "write") {
    setBusy(mode);
    setResult(null);
    try {
      const res = await authFetch("/api/os/admin/site-skill", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sources, mode, focus: focus || undefined }),
      });
      const data = (await res.json().catch(() => ({}))) as { cards?: Card[]; errors?: { source: string; error: string }[]; result?: ImportResult; error?: string };
      setCards(data.cards ?? null);
      setErrors(data.errors ?? []);
      if (data.error) say(data.error, "warn");
      if (data.result) {
        setResult(data.result);
        if (data.result.ok) {
          say(`הסקיל נכתב ונכנס לתור (ציון ${data.result.score})`);
          onDone();
        } else say(data.result.error || "הכתיבה נכשלה", "warn");
      }
    } catch {
      say("אין חיבור כרגע", "warn");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="os-panel relative overflow-hidden rounded-[24px] p-4 sm:p-6">
      <div className="pointer-events-none absolute -top-20 end-0 h-48 w-72 rounded-full bg-[#ff7a45]/12 blur-[80px]" aria-hidden />
      <div className="relative">
        <p className={`text-[12px] font-bold tracking-[0.16em] text-[#ffb35c] ${F}`}>שלב 3 · מאתר לסקיל</p>
        <h3 className={`mt-1 text-[20px] font-extrabold text-white sm:text-[22px] ${F}`}>אתר אחד, או כמה ביחד, הופכים לסקיל</h3>
        <p className={`mt-1 max-w-2xl text-[13px] leading-relaxed text-white/50 ${F}`}>
          המפעל קורא את מסמכי העיצוב, ה-CSS, עמוד הבית והרכיבים, מחלץ DNA, וה-AI כותב סקיל מלא שנכנס לתור. כמה מקורות ביחד יוצרים סקיל ממוזג אחד. ריפו פרטי אפשר להעלות כ-ZIP (ב-GitHub: Code ואז Download ZIP).
        </p>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <div className="flex shrink-0 rounded-xl border border-white/[0.1] bg-black/40 p-1">
            {(["github", "url"] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKind(k)}
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-[12px] font-bold ${F} ${kind === k ? "bg-white text-black" : "text-white/55"}`}
              >
                {k === "github" ? <Github className="size-3.5" /> : <Globe className="size-3.5" />}
                {k === "github" ? "ריפו" : "אתר חי"}
              </button>
            ))}
          </div>
          <input
            className={input}
            dir="ltr"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), add())}
            placeholder={kind === "github" ? "owner/repo" : "https://example.co.il"}
            maxLength={300}
          />
          <div className="flex gap-2">
            <button type="button" onClick={add} disabled={!value.trim() || sources.length >= 6} className={ghost}>
              <Plus className="size-4" /> הוספה
            </button>
            <input ref={zipRef} type="file" accept=".zip" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void addZip(f); e.target.value = ""; }} />
            <button type="button" onClick={() => zipRef.current?.click()} disabled={busy === "zip" || sources.length >= 6} className={ghost}>
              <FileArchive className="size-4" /> {busy === "zip" ? "קורא…" : "ZIP"}
            </button>
          </div>
        </div>

        {sources.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {sources.map((s, i) => (
              <span key={i} className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-[#ff7a45]/30 bg-[#ff7a45]/[0.07] py-1 pe-1.5 ps-3 text-[12px] text-[#ffd2b8]">
                <span dir="ltr" className="truncate">{label(s)}</span>
                <button type="button" aria-label="הסרה" onClick={() => { setSources(sources.filter((_, j) => j !== i)); setCards(null); }} className="flex size-6 items-center justify-center rounded-full hover:bg-white/10">
                  <X className="size-3.5" />
                </button>
              </span>
            ))}
          </div>
        )}

        <textarea
          className={`${input} mt-3 min-h-[70px] resize-y`}
          value={focus}
          onChange={(e) => setFocus(e.target.value)}
          maxLength={600}
          placeholder="כיוון אופציונלי: למשל 'סקיל לקליניקות יוקרה, עם הזמנת תור' או 'לשמור את התנועה של הראשון ואת הצבעים של השני'"
        />

        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" disabled={!sources.length || busy !== null} onClick={() => void run("preview")} className={ghost}>
            <Sparkles className="size-4" /> {busy === "preview" ? "קורא…" : "קריאת ה-DNA"}
          </button>
          <button type="button" disabled={!sources.length || busy !== null} onClick={() => void run("write")} className={btn}>
            <Wand2 className="size-4" /> {busy === "write" ? "כותב סקיל… (עד 2 דקות)" : sources.length > 1 ? "כתיבת סקיל ממוזג" : "כתיבת הסקיל"}
          </button>
        </div>

        {errors.map((e) => (
          <p key={e.source} className={`mt-3 rounded-xl border border-[#ffb35c]/25 bg-[#ff7a45]/[0.06] px-3 py-2 text-[12px] text-[#ffd9a3] ${F}`}>
            <span dir="ltr" className="font-mono">{e.source}</span>: {e.error}
          </p>
        ))}

        {cards && cards.length > 0 && (
          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            {cards.map((c) => (
              <div key={c.name} className="rounded-2xl border border-white/[0.08] bg-black/30 p-3.5">
                <p className={`text-[14px] font-extrabold text-white ${F}`} dir="ltr">{c.name}</p>
                {c.colors.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {c.colors.map((h) => (
                      <span key={h} title={h} className="size-6 rounded-md border border-white/15" style={{ background: h }} />
                    ))}
                  </div>
                )}
                <dl className={`mt-2 space-y-1 text-[12px] text-white/60 ${F}`}>
                  <div><dt className="inline text-white/35">טכנולוגיה: </dt><dd className="inline" dir="ltr">{c.stack.join(", ") || "לא זוהה"}</dd></div>
                  <div><dt className="inline text-white/35">גופנים: </dt><dd className="inline">{c.fonts.join(", ") || "לא זוהו"}</dd></div>
                  {c.sections.length > 0 && <div><dt className="inline text-white/35">מבנה: </dt><dd className="inline" dir="ltr">{c.sections.join(" → ")}</dd></div>}
                  <div><dt className="inline text-white/35">מסמכי אפיון: </dt><dd className="inline">{c.docs.length ? c.docs.length : "אין"} · משתני CSS: {c.vars} · {c.rtl ? "RTL" : "בלי RTL"}</dd></div>
                </dl>
              </div>
            ))}
          </div>
        )}

        {result?.ok && (
          <p className={`mt-4 rounded-xl border border-emerald-400/25 bg-emerald-400/[0.06] px-4 py-3 text-[13px] text-emerald-100 ${F}`}>
            «{result.title}» נכתב, קיבל ציון {result.score}, ומחכה בתור למטה לבדיקה שלך.
          </p>
        )}
      </div>
    </section>
  );
}
