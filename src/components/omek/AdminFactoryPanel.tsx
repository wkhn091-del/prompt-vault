"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Archive, Check, ChevronDown, Copy, FileUp, RotateCcw, Search, Send, ShieldCheck, Sparkles } from "lucide-react";
import { authFetch } from "@/lib/auth-fetch";
import {
  SKILL_ACCESS,
  SKILL_ACCESS_LABELS,
  SKILL_KIND_LABELS,
  SKILL_STATUS_LABELS,
  type AdminSkillRow,
  type ImportResult,
  type QualityReport,
  type SkillAccess,
  type SkillDna,
  type SkillStatus,
} from "@/lib/omek/factory/catalog";
import { copyPlainText } from "./protected-copy";
import { SiteToSkillCard } from "./SiteToSkillCard";
import { VideoToSkillCard } from "./VideoToSkillCard";
import { CountUp } from "./CountUp";

type Say = (m: string, t?: "ok" | "warn") => void;

const F = "[font-family:var(--font-heebo),sans-serif]";
const input = `w-full rounded-xl border border-[#ff7a45]/20 bg-black/55 px-3.5 py-2.5 text-[16px] text-white outline-none transition placeholder:text-white/25 focus:border-[#ff7a45]/50 focus:shadow-[0_0_0_3px_rgba(255,122,69,0.12)] sm:text-[14px] ${F}`;
const btn = `inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] px-4 text-[13px] font-bold text-[#1a0e08] shadow-[0_8px_24px_-12px_rgba(255,122,69,0.85)] transition hover:brightness-110 disabled:opacity-50 ${F}`;
const ghost = `inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-white/[0.14] px-3 text-[12px] font-semibold text-white/75 transition hover:border-[#ff7a45]/40 hover:text-white disabled:opacity-40 ${F}`;

const MAX_BYTES = 3 * 1024 * 1024;
const FILTERS: (SkillStatus | "all")[] = ["review", "published", "draft", "archived", "all"];

async function api<T>(url: string, init?: RequestInit): Promise<{ ok: boolean; data: T & { error?: string } }> {
  try {
    const res = await authFetch(url, init);
    const data = (await res.json().catch(() => ({}))) as T & { error?: string };
    return { ok: res.ok, data };
  } catch {
    return { ok: false, data: { error: "אין חיבור" } as T & { error?: string } };
  }
}

function toBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

function scoreTone(score: number): string {
  if (score >= 75) return "border-emerald-400/30 bg-emerald-400/10 text-emerald-200";
  if (score >= 50) return "border-[#ffb35c]/35 bg-[#ffb35c]/10 text-[#ffd9a3]";
  return "border-rose-400/30 bg-rose-400/10 text-rose-200";
}

type Detail = {
  skill: AdminSkillRow;
  version: { version: number; skill_md: string; files: { path: string }[]; dna: SkillDna; changelog: string | null; created_at: string } | null;
  versions: { version: number; changelog: string | null; created_at: string }[];
  atoms: { kind: string; title: string }[];
};

/** /admin/vault › מפעל הסקילים — import skills, review the queue, publish. */
export function AdminFactoryPanel({ say }: { say: Say }) {
  const [filter, setFilter] = useState<SkillStatus | "all">("review");
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<AdminSkillRow[] | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [err, setErr] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(async () => {
    const params = new URLSearchParams({ status: filter });
    if (q.trim()) params.set("q", q.trim());
    const r = await api<{ skills: AdminSkillRow[]; counts: Record<string, number> }>(`/api/os/admin/skills?${params}`);
    if (!r.ok) return setErr(r.data.error || "שגיאה");
    setErr(null);
    setRows(r.data.skills);
    if (filter === "all") setCounts(r.data.counts);
  }, [filter, q]);

  useEffect(() => {
    const id = window.setTimeout(() => void load(), q ? 300 : 0);
    return () => window.clearTimeout(id);
  }, [load, q]);

  useEffect(() => {
    // Counts for the tabs come from one "all" read.
    void api<{ counts: Record<string, number> }>("/api/os/admin/skills?status=all").then((r) => r.ok && setCounts(r.data.counts));
  }, [rows]);

  async function patch(id: string, body: Record<string, unknown>, okMsg: string) {
    const r = await api<{ skill: AdminSkillRow }>("/api/os/admin/skills", { method: "PATCH", body: JSON.stringify({ id, ...body }) });
    if (!r.ok) return say(r.data.error || "הפעולה נכשלה", "warn");
    say(okMsg);
    void load();
  }

  return (
    <div className="space-y-6" dir="rtl">
      <FactoryHeader counts={counts} />
      <ImportCard say={say} onDone={() => void load()} />
      <SiteToSkillCard say={say} onDone={() => void load()} />
      <VideoToSkillCard say={say} onDone={() => void load()} />

      <section className="os-panel rounded-[24px] p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 scrollbar-none">
            {FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`h-9 shrink-0 rounded-full px-3.5 text-[12px] font-bold transition ${F} ${
                  filter === f ? "bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] text-[#1a0e08]" : "border border-white/[0.12] text-white/55 hover:text-white"
                }`}
              >
                {f === "all" ? "הכול" : SKILL_STATUS_LABELS[f]}
                {f !== "all" && counts[f] ? <span className="os-num ms-1.5 opacity-70">{counts[f]}</span> : null}
              </button>
            ))}
          </div>
          <label className="relative block sm:w-64">
            <Search className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-white/30" />
            <input className={`${input} pe-9`} placeholder="חיפוש לפי שם או תחום" value={q} onChange={(e) => setQ(e.target.value)} maxLength={80} />
          </label>
        </div>

        {err && <p className={`mt-4 rounded-xl border border-rose-400/25 bg-rose-400/[0.06] px-4 py-3 text-[13px] text-rose-200 ${F}`}>{err}</p>}
        {!rows && !err && <div className="mt-4 h-40 animate-pulse rounded-2xl bg-white/[0.03]" />}
        {rows && rows.length === 0 && (
          <p className={`mt-6 py-10 text-center text-[14px] text-white/40 ${F}`}>
            {filter === "review" ? "אין סקילים שממתינים לבדיקה. מעלים קבצים למעלה והם יופיעו כאן." : "אין כאן סקילים עדיין."}
          </p>
        )}
        <div className="mt-4 space-y-2.5">
          {rows?.map((s) => (
            <SkillRow
              key={s.id}
              s={s}
              open={open === s.id}
              onToggle={() => setOpen(open === s.id ? null : s.id)}
              onPatch={patch}
              say={say}
            />
          ))}
        </div>
      </section>
    </div>
  );
}

function FactoryHeader({ counts }: { counts: Record<string, number> }) {
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const stats = [
    ["סקילים במפעל", total],
    ["ממתינים לבדיקה", counts.review || 0],
    ["פורסמו", counts.published || 0],
  ] as const;
  return (
    <section className="os-panel relative overflow-hidden rounded-[28px] p-5 sm:p-7">
      <div className="pointer-events-none absolute -top-24 start-10 h-56 w-80 rounded-full bg-[#ff7a45]/15 blur-[90px]" aria-hidden />
      <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-xl">
          <p className={`text-[12px] font-bold tracking-[0.18em] text-[#ffb35c] ${F}`}>מפעל הסקילים</p>
          <h2 className={`os-title mt-2 text-[26px] font-extrabold sm:text-[32px] ${F}`}>כל סקיל שנכנס, נבדק ומקבל ציון</h2>
          <p className={`mt-2 text-[14px] leading-relaxed text-white/55 ${F}`}>
            מעלים SKILL.md, קובץ .skill או תיקייה שלמה מהדרייב כ-ZIP. המפעל מנקה מפתחות ופרטי קשר, מחלץ את ה-DNA העיצובי, מפרק לאבני בניין ושם בתור לבדיקה. רק מה שאתה מפרסם מגיע ללקוחות.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
          {stats.map(([label, n]) => (
            <div key={label} className="rounded-2xl border border-white/[0.08] bg-black/30 px-3 py-3 text-center sm:px-5">
              <div className="os-num text-[24px] font-extrabold text-white sm:text-[28px]"><CountUp value={Number(n) || 0} /></div>
              <div className={`mt-0.5 text-[11px] text-white/45 sm:text-[12px] ${F}`}>{label}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function ImportCard({ say, onDone }: { say: Say; onDone: () => void }) {
  const [strip, setStrip] = useState(true);
  const [publish, setPublish] = useState(false);
  const [fromDrive, setFromDrive] = useState(true);
  const [access, setAccess] = useState<SkillAccess>("pro");
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const [log, setLog] = useState<ImportResult[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  async function run(files: File[]) {
    const list = files.filter((f) => /\.(md|txt|skill|zip|json)$/i.test(f.name));
    if (!list.length) return say("הקבצים הנתמכים: .md, .txt, .skill, .zip, .json", "warn");
    setBusy(true);
    const out: ImportResult[] = [];
    for (const f of list) {
      if (f.size > MAX_BYTES) {
        out.push({ file: f.name, ok: false, error: "הקובץ גדול מ-3MB. אפשר לפצל ל-ZIP קטנים יותר." });
        setLog([...out]);
        continue;
      }
      const binary = /\.(skill|zip)$/i.test(f.name);
      const payload = binary ? { name: f.name, base64: toBase64(await f.arrayBuffer()) } : { name: f.name, text: await f.text() };
      const r = await api<{ results: ImportResult[] }>("/api/os/admin/skills", {
        method: "POST",
        body: JSON.stringify({ file: payload, stripContacts: strip, autoPublish: publish, access, source: fromDrive ? "drive" : "upload" }),
      });
      if (!r.ok) out.push({ file: f.name, ok: false, error: r.data.error || "הייבוא נכשל" });
      else out.push(...r.data.results);
      setLog([...out]);
    }
    setBusy(false);
    const ok = out.filter((x) => x.ok && !x.duplicate).length;
    say(ok ? `נקלטו ${ok} סקילים` : "לא נקלטו סקילים חדשים", ok ? "ok" : "warn");
    onDone();
  }

  const toggle = (on: boolean, set: (v: boolean) => void, text: string) => (
    <button
      type="button"
      onClick={() => set(!on)}
      aria-pressed={on}
      className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-xl border px-3 text-start text-[13px] transition ${F} ${
        on ? "border-[#ff7a45]/45 bg-[#ff7a45]/[0.08] text-white" : "border-white/[0.1] text-white/55"
      }`}
    >
      <span className={`flex size-5 shrink-0 items-center justify-center rounded-md border ${on ? "border-[#ffb35c] bg-[#ffb35c] text-[#1a0e08]" : "border-white/25"}`}>
        {on && <Check className="size-3.5" />}
      </span>
      {text}
    </button>
  );

  return (
    <section className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          void run(Array.from(e.dataTransfer.files));
        }}
        className={`os-panel relative flex min-h-[220px] flex-col items-center justify-center rounded-[24px] border-2 border-dashed p-6 text-center transition ${
          drag ? "border-[#ffb35c] bg-[#ff7a45]/[0.07]" : "border-[#ff7a45]/25"
        }`}
      >
        <span className="flex size-14 items-center justify-center rounded-2xl border border-[#ff7a45]/30 bg-[#ff7a45]/[0.08] text-[#ffb35c]">
          <FileUp className="size-6" />
        </span>
        <h3 className={`mt-4 text-[18px] font-extrabold text-white ${F}`}>גוררים לכאן סקילים</h3>
        <p className={`mt-1 max-w-sm text-[13px] leading-relaxed text-white/50 ${F}`}>
          SKILL.md, קובץ .skill, או תיקייה מהדרייב שהורדת כ-ZIP (לחיצה ימנית על התיקייה ואז הורדה). אפשר כמה קבצים בבת אחת.
        </p>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".md,.txt,.skill,.zip,.json"
          className="hidden"
          onChange={(e) => {
            void run(Array.from(e.target.files || []));
            e.target.value = "";
          }}
        />
        <button type="button" disabled={busy} onClick={() => inputRef.current?.click()} className={`${btn} mt-5 px-6`}>
          {busy ? "קולט…" : "בחירת קבצים"}
        </button>
      </div>

      <div className="os-panel space-y-2.5 rounded-[24px] p-4 sm:p-5">
        <p className={`mb-1 text-[12px] font-semibold text-white/45 ${F}`}>הגדרות לייבוא</p>
        {toggle(strip, setStrip, "להחליף טלפונים ומיילים בתבנית (מומלץ)")}
        {toggle(fromDrive, setFromDrive, "הקבצים מהדרייב שלי")}
        {toggle(publish, setPublish, "לפרסם מיד סקיל עם ציון 50 ומעלה")}
        <div className="flex items-center gap-2 pt-1">
          <span className={`text-[12px] text-white/45 ${F}`}>פתוח למסלול:</span>
          {SKILL_ACCESS.map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => setAccess(a)}
              className={`h-8 rounded-full px-3 text-[12px] font-bold ${F} ${access === a ? "bg-white text-black" : "border border-white/[0.12] text-white/55"}`}
            >
              {SKILL_ACCESS_LABELS[a]}
            </button>
          ))}
        </div>
        {log.length > 0 && (
          <ul className="mt-3 max-h-56 space-y-1.5 overflow-y-auto border-t border-white/[0.06] pt-3">
            {log.map((r, i) => (
              <li key={`${r.file}-${i}`} className={`flex items-start gap-2 text-[12px] leading-snug ${F}`}>
                <span className={`mt-0.5 size-2 shrink-0 rounded-full ${r.ok ? (r.duplicate ? "bg-white/30" : "bg-emerald-400") : "bg-rose-400"}`} />
                <span className="min-w-0 flex-1 text-white/70">
                  <span className="font-semibold text-white">{r.title || r.file}</span>
                  {r.ok
                    ? r.duplicate
                      ? " · כבר קיים, לא נוסף שוב"
                      : ` · גרסה ${r.version} · ציון ${r.score} · ${r.status ? SKILL_STATUS_LABELS[r.status] : ""}`
                    : ` · ${r.error}`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function SkillRow({
  s,
  open,
  onToggle,
  onPatch,
  say,
}: {
  s: AdminSkillRow;
  open: boolean;
  onToggle: () => void;
  onPatch: (id: string, body: Record<string, unknown>, okMsg: string) => Promise<void>;
  say: Say;
}) {
  const report = s.quality_report as QualityReport;
  const warnings = (report.issues || []).filter((i) => i.level !== "info");
  return (
    <article className="overflow-hidden rounded-2xl border border-white/[0.08] bg-black/25">
      <div className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:p-4">
        <button type="button" onClick={onToggle} className="flex min-w-0 flex-1 items-center gap-3 text-start">
          <span className={`os-num flex size-12 shrink-0 flex-col items-center justify-center rounded-xl border text-[16px] font-extrabold ${scoreTone(s.quality_score)}`}>
            {s.quality_score}
          </span>
          <span className="min-w-0 flex-1">
            <span className={`block truncate text-[15px] font-bold text-white ${F}`}>{s.title}</span>
            <span className={`mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-white/45 ${F}`}>
              <span dir="ltr" className="font-mono text-[11px] text-white/35">{s.slug}</span>
              <span>{SKILL_KIND_LABELS[s.kind]}</span>
              {s.domain && <span>· {s.domain}</span>}
              <span>· גרסה {s.current_version}</span>
              <span>· {SKILL_ACCESS_LABELS[s.access]}</span>
              {warnings.length > 0 && <span className="text-[#ffd9a3]">· {warnings.length} הערות</span>}
            </span>
          </span>
          <ChevronDown className={`size-4 shrink-0 text-white/35 transition ${open ? "rotate-180" : ""}`} />
        </button>
        <div className="flex flex-wrap gap-1.5">
          {s.status !== "published" && (
            <button type="button" className={btn} onClick={() => void onPatch(s.id, { status: "published" }, "הסקיל פורסם")}>
              <Send className="size-4" /> פרסום
            </button>
          )}
          {s.status === "published" && (
            <button type="button" className={ghost} onClick={() => void onPatch(s.id, { status: "review" }, "הסקיל חזר לבדיקה")}>
              <RotateCcw className="size-4" /> החזרה לבדיקה
            </button>
          )}
          {s.status !== "archived" && (
            <button type="button" className={ghost} onClick={() => void onPatch(s.id, { status: "archived" }, "הסקיל עבר לארכיון")}>
              <Archive className="size-4" /> ארכיון
            </button>
          )}
          {s.status === "archived" && (
            <button type="button" className={ghost} onClick={() => void onPatch(s.id, { status: "review" }, "הסקיל חזר לתור")}>
              <RotateCcw className="size-4" /> החזרה לתור
            </button>
          )}
        </div>
      </div>
      {open && <SkillDetail id={s.id} access={s.access} onPatch={onPatch} say={say} />}
    </article>
  );
}

function SkillDetail({
  id,
  access,
  onPatch,
  say,
}: {
  id: string;
  access: SkillAccess;
  onPatch: (id: string, body: Record<string, unknown>, okMsg: string) => Promise<void>;
  say: Say;
}) {
  const [d, setD] = useState<Detail | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [showText, setShowText] = useState(false);

  useEffect(() => {
    let alive = true;
    void api<Detail>(`/api/os/admin/skills?id=${id}`).then((r) => {
      if (!alive) return;
      if (!r.ok) setErr(r.data.error || "שגיאה");
      else setD(r.data);
    });
    return () => {
      alive = false;
    };
  }, [id]);

  if (err) return <p className={`border-t border-white/[0.06] p-4 text-[13px] text-rose-200 ${F}`}>{err}</p>;
  if (!d) return <div className="m-4 h-32 animate-pulse rounded-xl bg-white/[0.03]" />;
  const dna = d.version?.dna;
  const report = d.skill.quality_report as QualityReport;

  return (
    <div className="space-y-5 border-t border-white/[0.06] p-4 sm:p-5">
      {d.skill.summary && <p className={`text-[14px] leading-relaxed text-white/65 ${F}`}>{d.skill.summary}</p>}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-white/[0.07] p-3.5">
          <p className={`mb-2 flex items-center gap-1.5 text-[12px] font-bold text-white/50 ${F}`}>
            <Sparkles className="size-3.5 text-[#ffb35c]" /> DNA עיצובי
          </p>
          {dna?.colors?.length ? (
            <div className="mb-2.5 flex flex-wrap gap-1.5">
              {dna.colors.slice(0, 14).map((c) => (
                <span key={c} title={c} className="size-6 rounded-md border border-white/15" style={{ background: c }} />
              ))}
            </div>
          ) : null}
          <dl className={`space-y-1 text-[12px] text-white/60 ${F}`}>
            {dna?.fonts?.length ? <div><dt className="inline text-white/35">פונטים: </dt><dd className="inline">{dna.fonts.join(", ")}</dd></div> : null}
            {dna?.libraries?.length ? <div><dt className="inline text-white/35">טכנולוגיה: </dt><dd className="inline" dir="ltr">{dna.libraries.join(", ")}</dd></div> : null}
            <div><dt className="inline text-white/35">עברית ונייד: </dt><dd className="inline">{dna?.rtl ? "RTL" : "בלי RTL"} · {dna?.mobile ? "יש התייחסות לנייד" : "אין התייחסות לנייד"}</dd></div>
          </dl>
        </div>

        <div className="rounded-xl border border-white/[0.07] p-3.5">
          <p className={`mb-2 flex items-center gap-1.5 text-[12px] font-bold text-white/50 ${F}`}>
            <ShieldCheck className="size-3.5 text-[#ffb35c]" /> בדיקת איכות
          </p>
          <ul className="space-y-1">
            {(report.checks || []).map((c) => (
              <li key={c.code} className={`flex items-center gap-2 text-[12px] ${F} ${c.ok ? "text-white/70" : "text-white/35"}`}>
                <span className={`size-1.5 rounded-full ${c.ok ? "bg-emerald-400" : "bg-white/20"}`} /> {c.label}
              </li>
            ))}
          </ul>
          {(report.issues || []).filter((i) => i.level !== "info").map((i) => (
            <p key={i.code} className={`mt-2 rounded-lg bg-[#ffb35c]/[0.08] px-2.5 py-1.5 text-[12px] text-[#ffd9a3] ${F}`}>{i.message}</p>
          ))}
        </div>

        <div className="rounded-xl border border-white/[0.07] p-3.5">
          <p className={`mb-2 text-[12px] font-bold text-white/50 ${F}`}>אבני בניין ({d.atoms.length})</p>
          <ul className="max-h-40 space-y-1 overflow-y-auto">
            {d.atoms.map((a, i) => (
              <li key={`${a.title}-${i}`} className={`truncate text-[12px] text-white/60 ${F}`}>
                <span className="me-1.5 rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] text-white/45" dir="ltr">{a.kind}</span>
                {a.title}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className={`text-[12px] text-white/45 ${F}`}>פתוח למסלול:</span>
        {SKILL_ACCESS.map((a) => (
          <button
            key={a}
            type="button"
            onClick={() => a !== access && void onPatch(id, { access: a }, `הסקיל פתוח עכשיו למסלול ${SKILL_ACCESS_LABELS[a]}`)}
            className={`h-8 rounded-full px-3 text-[12px] font-bold ${F} ${access === a ? "bg-white text-black" : "border border-white/[0.12] text-white/55"}`}
          >
            {SKILL_ACCESS_LABELS[a]}
          </button>
        ))}
        <span className="flex-1" />
        <button type="button" className={ghost} onClick={() => setShowText(!showText)}>
          {showText ? "הסתרת הטקסט" : "הצגת הטקסט המלא"}
        </button>
        {d.version && (
          <button
            type="button"
            className={ghost}
            onClick={() => void copyPlainText(d.version!.skill_md).then((ok) => say(ok ? "הטקסט הועתק" : "ההעתקה נכשלה", ok ? "ok" : "warn"))}
          >
            <Copy className="size-4" /> העתקה
          </button>
        )}
      </div>

      {showText && d.version && (
        <pre dir="auto" className="max-h-[420px] overflow-auto whitespace-pre-wrap rounded-xl border border-white/[0.07] bg-black/50 p-4 text-[12px] leading-relaxed text-white/75">
          {d.version.skill_md}
        </pre>
      )}

      {d.versions.length > 1 && (
        <div>
          <p className={`mb-1.5 text-[12px] font-bold text-white/45 ${F}`}>גרסאות</p>
          <ul className="space-y-1">
            {d.versions.map((v) => (
              <li key={v.version} className={`text-[12px] text-white/55 ${F}`}>
                <span className="os-num text-white/80">v{v.version}</span> · {new Date(v.created_at).toLocaleDateString("he-IL")} · {v.changelog || ""}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
