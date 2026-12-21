"use client";

import { useRef, useState } from "react";
import { Clapperboard, Film, Link2, Sparkles, Upload, Wand2, X } from "lucide-react";
import { authFetch } from "@/lib/auth-fetch";
import type { ImportResult } from "@/lib/omek/factory/catalog";

type Say = (m: string, t?: "ok" | "warn") => void;
type Source = { type: "youtube"; url: string } | { type: "upload"; path: string; name: string };
type Card = {
  title: string;
  summary: string;
  aspect: string;
  duration: number;
  cutsPerMinute: number;
  palette: string[];
  hook: string;
  technique: string;
  shots: { at: string; text: string }[];
  signatures: string[];
};

const F = "[font-family:var(--font-heebo),sans-serif]";
const input = `w-full rounded-xl border border-[#ff7a45]/20 bg-black/55 px-3.5 py-2.5 text-[16px] text-white outline-none transition placeholder:text-white/25 focus:border-[#ff7a45]/50 sm:text-[14px] ${F}`;
const btn = `inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] px-4 text-[13px] font-bold text-[#1a0e08] shadow-[0_8px_24px_-12px_rgba(255,122,69,0.85)] transition hover:brightness-110 disabled:opacity-50 ${F}`;
const ghost = `inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/[0.14] px-4 text-[13px] font-semibold text-white/75 transition hover:border-[#ff7a45]/40 hover:text-white disabled:opacity-40 ${F}`;
const TYPES = ["video/mp4", "video/quicktime", "video/webm"];

/** Uploads straight to the private bucket with a one-time signed URL, reporting progress. */
function putToSigned(url: string, file: File, onProgress: (p: number) => void): Promise<boolean> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => resolve(xhr.status >= 200 && xhr.status < 300);
    xhr.onerror = () => resolve(false);
    const body = new FormData();
    body.append("cacheControl", "3600");
    body.append("", file);
    xhr.send(body);
  });
}

/** /admin/vault › מפעל › סרטון לסקיל: Gemini watches a reference video, and the AI writes a skill for videos in that style. */
export function VideoToSkillCard({ say, onDone }: { say: Say; onDone: () => void }) {
  const [kind, setKind] = useState<"youtube" | "upload">("youtube");
  const [url, setUrl] = useState("");
  const [source, setSource] = useState<Source | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [focus, setFocus] = useState("");
  const [card, setCard] = useState<Card | null>(null);
  const [dna, setDna] = useState<unknown>(null);
  const [busy, setBusy] = useState<"upload" | "analyse" | "write" | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  function applyLink() {
    const v = url.trim();
    if (!/^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//i.test(v)) return say("צריך קישור YouTube ציבורי", "warn");
    setSource({ type: "youtube", url: v });
    setCard(null);
    setDna(null);
  }

  async function upload(file: File) {
    if (!TYPES.includes(file.type)) return say("אפשר להעלות MP4, MOV או WebM", "warn");
    setBusy("upload");
    setProgress(0);
    try {
      const res = await authFetch("/api/os/admin/video-skill", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "upload", name: file.name, size: file.size, type: file.type }),
      });
      const data = (await res.json().catch(() => ({}))) as { path?: string; signedUrl?: string; error?: string };
      if (!res.ok || !data.path || !data.signedUrl) return say(data.error || "ההעלאה נכשלה", "warn");
      const ok = await putToSigned(data.signedUrl, file, setProgress);
      if (!ok) return say("ההעלאה נכשלה. בתוכנית החינמית של Supabase אפשר עד 50MB לקובץ.", "warn");
      setSource({ type: "upload", path: data.path, name: file.name });
      setCard(null);
      setDna(null);
    } catch {
      say("אין חיבור כרגע", "warn");
    } finally {
      setBusy(null);
      setProgress(null);
    }
  }

  async function run(action: "analyse" | "write") {
    if (!source) return;
    setBusy(action);
    setResult(null);
    try {
      const res = await authFetch("/api/os/admin/video-skill", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action, source, focus: focus || undefined, ...(action === "write" ? { dna } : {}) }),
      });
      const data = (await res.json().catch(() => ({}))) as { card?: Card; dna?: unknown; result?: ImportResult; error?: string };
      if (data.error) say(data.error, "warn");
      if (data.card) setCard(data.card);
      if (data.dna) setDna(data.dna);
      // An uploaded file is used once: Gemini's copy and ours are deleted after watching.
      if (action === "analyse" && source.type === "upload" && data.dna) setSource({ ...source, path: "used" });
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

  const canAnalyse = Boolean(source && !(source.type === "upload" && source.path === "used"));

  return (
    <section className="os-panel relative overflow-hidden rounded-[24px] p-4 sm:p-6">
      <div className="pointer-events-none absolute -top-20 start-0 h-48 w-72 rounded-full bg-[#ffb35c]/10 blur-[80px]" aria-hidden />
      <div className="relative">
        <p className={`text-[12px] font-bold tracking-[0.16em] text-[#ffb35c] ${F}`}>שלב 4 · מסרטון לסקיל</p>
        <h3 className={`mt-1 text-[20px] font-extrabold text-white sm:text-[22px] ${F}`}>סרטון שאהבת הופך לסקיל לסרטונים באותו סגנון</h3>
        <p className={`mt-1 max-w-2xl text-[13px] leading-relaxed text-white/50 ${F}`}>
          Gemini צופה בסרטון ומפרק אותו: הוק, קצב חיתוכים, שוטים, מצלמה ותאורה, צבע, דמויות, טקסט וסאונד. ה-AI כותב סקיל שמייצר סרטונים חדשים באותו סגנון לאתר או לעסק שלך, עם פרומפטים מוכנים ל-Veo, Kling ו-Runway ומסלול קוד ב-GSAP.
        </p>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <div className="flex shrink-0 rounded-xl border border-white/[0.1] bg-black/40 p-1">
            {(["youtube", "upload"] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKind(k)}
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-[12px] font-bold ${F} ${kind === k ? "bg-white text-black" : "text-white/55"}`}
              >
                {k === "youtube" ? <Link2 className="size-3.5" /> : <Upload className="size-3.5" />}
                {k === "youtube" ? "קישור YouTube" : "קובץ"}
              </button>
            ))}
          </div>
          {kind === "youtube" ? (
            <>
              <input
                className={input}
                dir="ltr"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), applyLink())}
                placeholder="https://youtube.com/shorts/…"
                maxLength={300}
              />
              <button type="button" onClick={applyLink} disabled={!url.trim()} className={ghost}>
                <Film className="size-4" /> להשתמש
              </button>
            </>
          ) : (
            <>
              <input ref={fileRef} type="file" accept="video/mp4,video/quicktime,video/webm" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = ""; }} />
              <button type="button" onClick={() => fileRef.current?.click()} disabled={busy !== null} className={`${ghost} flex-1`}>
                <Upload className="size-4" /> {busy === "upload" ? `מעלה… ${progress ?? 0}%` : "בחירת סרטון (MP4, MOV, WebM)"}
              </button>
            </>
          )}
        </div>

        {busy === "upload" && progress !== null && (
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
            <div className="os-ten-fill h-full rounded-full bg-gradient-to-l from-[#ffb35c] to-[#ff7a45]" style={{ transform: `scaleX(${progress / 100})` }} />
          </div>
        )}

        {source && (
          <div className="mt-3 flex flex-wrap gap-2">
            <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-[#ff7a45]/30 bg-[#ff7a45]/[0.07] py-1 pe-1.5 ps-3 text-[12px] text-[#ffd2b8]">
              <Clapperboard className="size-3.5 shrink-0" />
              <span dir="ltr" className="truncate">{source.type === "youtube" ? source.url.replace(/^https:\/\//, "") : source.name}</span>
              <button type="button" aria-label="הסרה" onClick={() => { setSource(null); setCard(null); setDna(null); }} className="flex size-6 items-center justify-center rounded-full hover:bg-white/10">
                <X className="size-3.5" />
              </button>
            </span>
          </div>
        )}

        <textarea
          className={`${input} mt-3 min-h-[70px] resize-y`}
          value={focus}
          onChange={(e) => setFocus(e.target.value)}
          maxLength={600}
          placeholder="כיוון אופציונלי: למשל 'סרטוני פרסום לאתר שלי באותו סגנון, עם דוגמניות' או 'רק את הקצב והטקסט המונפש'"
        />

        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" disabled={!canAnalyse || busy !== null} onClick={() => void run("analyse")} className={ghost}>
            <Sparkles className="size-4" /> {busy === "analyse" ? "Gemini צופה בסרטון… (עד 3 דקות)" : "ניתוח הסרטון"}
          </button>
          <button type="button" disabled={!dna || busy !== null} onClick={() => void run("write")} className={btn}>
            <Wand2 className="size-4" /> {busy === "write" ? "כותב סקיל… (עד 2 דקות)" : "כתיבת הסקיל"}
          </button>
        </div>

        {card && (
          <div className="mt-4 rounded-2xl border border-white/[0.08] bg-black/30 p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className={`text-[15px] font-extrabold text-white ${F}`} dir="ltr">{card.title}</p>
              <p className={`text-[12px] text-white/45 ${F}`}>
                {card.aspect} · {card.duration} שניות · {card.cutsPerMinute} חיתוכים לדקה
              </p>
            </div>
            <p className={`mt-1.5 text-[13px] leading-relaxed text-white/65 ${F}`} dir="auto">{card.summary}</p>
            {card.palette.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {card.palette.map((h) => (
                  <span key={h} title={h} className="size-6 rounded-md border border-white/15" style={{ background: h }} />
                ))}
              </div>
            )}
            <dl className={`mt-3 grid gap-3 text-[12px] text-white/60 lg:grid-cols-2 ${F}`}>
              <div>
                <dt className="font-semibold text-white/40">הוק</dt>
                <dd className="mt-0.5" dir="auto">{card.hook}</dd>
                <dt className="mt-2 font-semibold text-white/40">טכניקה</dt>
                <dd className="mt-0.5" dir="auto">{card.technique}</dd>
                {card.signatures.length > 0 && (
                  <>
                    <dt className="mt-2 font-semibold text-white/40">חתימות הסגנון</dt>
                    <dd className="mt-0.5">
                      <ul className="list-disc space-y-0.5 ps-4" dir="auto">
                        {card.signatures.map((s) => <li key={s}>{s}</li>)}
                      </ul>
                    </dd>
                  </>
                )}
              </div>
              <div>
                <dt className="font-semibold text-white/40">שוטים</dt>
                <dd className="mt-1 space-y-1" dir="ltr">
                  {card.shots.map((s, i) => (
                    <p key={i} className="flex gap-2"><span className="shrink-0 font-mono text-[#ffb35c]/80">{s.at}</span><span className="text-white/65">{s.text}</span></p>
                  ))}
                </dd>
              </div>
            </dl>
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
