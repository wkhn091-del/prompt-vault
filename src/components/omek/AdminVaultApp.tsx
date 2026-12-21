"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  Plus,
  Upload,
  Users,
  Video,
  Lock,
  Factory,
} from "lucide-react";
import { authFetch } from "@/lib/auth-fetch";
import { createBrowserClient } from "@/lib/supabase";
import {
  KIND_LABELS,
  PROJECT_TYPE_LABELS,
  STAGE_LABELS,
  TIER_LABELS,
} from "@/lib/omek/taxonomy";
import {
  ACCESS_TIERS,
  ASSET_KINDS,
  PROJECT_TYPES,
  WORK_STAGES,
  type AccessTier,
  type AssetKind,
  type ProjectType,
  type WorkStage,
} from "@/lib/omek/types";
import type { ClientAsset } from "./AssetCard";
import { AdminFactoryPanel } from "./AdminFactoryPanel";
import { OsHero, OsShell } from "./OsShell";
import { OsToast } from "./OsToast";
import { copyPlainText } from "./protected-copy";
import { useOsViewer } from "./useOsViewer";

type Tab = "factory" | "assets" | "links" | "codes" | "tiers";

type AdminAsset = {
  id: string;
  kind: AssetKind;
  title: string;
  summary: string | null;
  category: string | null;
  project_types: ProjectType[];
  stages: WorkStage[];
  access: AccessTier;
  href: string | null;
  video_url: string | null;
  published: boolean;
  created_at: string;
};

const input =
  "w-full rounded-xl border border-[#ff7a45]/20 bg-black/55 px-3.5 py-2.5 text-[16px] text-white outline-none transition placeholder:text-white/25 focus:border-[#ff7a45]/50 focus:shadow-[0_0_0_3px_rgba(255,122,69,0.12)] sm:text-[14px] [font-family:var(--font-heebo),sans-serif]";
const label = "mb-1 block text-[12px] font-semibold text-white/50 [font-family:var(--font-heebo),sans-serif]";
const btn =
  "inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] text-[#1a0e08] shadow-[0_8px_24px_-12px_rgba(255,122,69,0.85)] px-4 text-[13px] font-bold transition hover:brightness-110 disabled:opacity-50 [font-family:var(--font-heebo),sans-serif]";
const ghost =
  "inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl border border-white/[0.14] px-3 text-[12px] font-semibold text-white/75 transition hover:text-white [font-family:var(--font-heebo),sans-serif]";

async function api<T>(url: string, init?: RequestInit): Promise<{ ok: boolean; data: T & { error?: string } }> {
  try {
    const res = await authFetch(url, init);
    const data = (await res.json().catch(() => ({}))) as T & { error?: string };
    return { ok: res.ok, data };
  } catch {
    return { ok: false, data: { error: "אין חיבור" } as T & { error?: string } };
  }
}

/** /admin/vault — upload tutorials, add formats & skills, link them, manage codes and plans. */
export function AdminVaultApp() {
  const viewer = useOsViewer();
  const [tab, setTab] = useState<Tab>("factory");
  const [toast, setToast] = useState<{ msg: string; tone: "ok" | "warn" } | null>(null);
  const say = useCallback((msg: string, tone: "ok" | "warn" = "ok") => setToast({ msg, tone }), []);

  return (
    <OsShell accent="admin" active="admin">
      <div className="min-w-0" dir="rtl">
        <OsHero eyebrow="ניהול · בלי קוד" title="ניהול הכספת" sub="מפעל הסקילים, סרטונים ופורמטים, חיבורים לשיעורים, קודי גישה ומסלולי תלמידים. הכול במקום אחד." />

        {!viewer.ready ? (
          <div className="h-48 animate-pulse rounded-[24px] border border-white/[0.06] bg-gradient-to-b from-[#16120f] to-[#0c0a09]" />
        ) : !viewer.features.admin ? (
          <div className="os-panel relative overflow-hidden rounded-[28px] px-6 py-14 text-center sm:py-20">
            <div className="pointer-events-none absolute -top-20 left-1/2 h-48 w-96 -translate-x-1/2 rounded-full bg-[#ff7a45]/15 blur-[80px]" aria-hidden />
            <span className="relative mx-auto flex size-14 items-center justify-center rounded-2xl border border-[#d4af7a]/30 bg-[#d4af7a]/[0.08] text-[#f0d9a8]">
              <Lock className="size-6" />
            </span>
            <h2 className="os-title relative mt-5 text-[26px] font-extrabold [font-family:var(--font-heebo),sans-serif] sm:text-[32px]">
              המסך הזה פתוח לאדמין בלבד
            </h2>
            <p className="relative mx-auto mt-2 max-w-md text-[14px] leading-relaxed text-white/50 [font-family:var(--font-heebo),sans-serif]">
              כאן מנהלים את התכנים, קודי הגישה ומסלולי התלמידים. אם זה החשבון שלך, ודאו שהמייל שלך מוגדר כאדמין.
            </p>
            <a
              href="/library"
              className="relative mt-6 inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] px-6 text-[14px] font-extrabold text-[#1a0e08] shadow-[0_12px_30px_-14px_rgba(255,122,69,0.95)] transition hover:brightness-110 [font-family:var(--font-heebo),sans-serif]"
            >
              חזרה לספרייה
            </a>
          </div>
        ) : (
          <>
            <div className="-mx-1 mb-8 flex gap-2 overflow-x-auto px-1 pb-1 scrollbar-none" role="tablist">
              {([
                ["factory", "מפעל הסקילים", Factory],
                ["assets", "סרטונים וחומרים", Video],
                ["links", "חיבור סרטון לחומרים", Link2],
                ["codes", "קודי גישה", KeyRound],
                ["tiers", "מסלולי תלמידים", Users],
              ] as const).map(([id, text, Icon]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={tab === id}
                  onClick={() => setTab(id)}
                  className={`inline-flex h-11 shrink-0 items-center gap-2 rounded-xl px-4 text-[14px] font-bold transition [font-family:var(--font-heebo),sans-serif] ${
                    tab === id ? "bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] text-[#1a0e08] shadow-[0_8px_24px_-12px_rgba(255,122,69,0.85)]" : "border border-white/[0.1] bg-white/[0.03] text-white/55 hover:border-[#ff7a45]/35 hover:text-white"
                  }`}
                >
                  <Icon className="size-4" /> {text}
                </button>
              ))}
            </div>
            {tab === "factory" && <AdminFactoryPanel say={say} />}
            {tab === "assets" && <AssetsPanel say={say} />}
            {tab === "links" && <LinksPanel say={say} />}
            {tab === "codes" && <CodesPanel say={say} />}
            {tab === "tiers" && <TiersPanel say={say} />}
          </>
        )}
      </div>
      <OsToast message={toast?.msg ?? null} tone={toast?.tone} onDone={() => setToast(null)} />
    </OsShell>
  );
}

function Toggle<T extends string>({ all, value, onChange, labels }: { all: readonly T[]; value: T[]; onChange: (v: T[]) => void; labels: Record<T, string> }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {all.map((x) => {
        const on = value.includes(x);
        return (
          <button
            key={x}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((v) => v !== x) : [...value, x])}
            className={`h-8 rounded-full px-3 text-[12px] font-semibold [font-family:var(--font-heebo),sans-serif] ${on ? "bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] text-[#1a0e08] shadow-[0_8px_24px_-12px_rgba(255,122,69,0.85)]" : "border border-white/[0.12] text-white/55"}`}
          >
            {labels[x]}
          </button>
        );
      })}
    </div>
  );
}

const EMPTY_FORM = {
  kind: "video" as AssetKind,
  title: "",
  summary: "",
  body: "",
  category: "",
  project_types: [] as ProjectType[],
  stages: [] as WorkStage[],
  access: "course" as AccessTier,
  href: "",
  video_url: "",
};

function AssetsPanel({ say }: { say: (m: string, t?: "ok" | "warn") => void }) {
  const [rows, setRows] = useState<AdminAsset[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await api<{ assets: AdminAsset[] }>("/api/os/admin/assets");
    if (!r.ok) return setErr(r.data.error || "שגיאה");
    setErr(null);
    setRows(r.data.assets);
  }, []);
  useEffect(() => {
    const id = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(id);
  }, [load]);

  async function upload(file: File) {
    const type = file.type || "video/mp4";
    setProgress("מכינים העלאה…");
    const r = await api<{ bucket: string; path: string; token: string; publicUrl: string }>("/api/os/admin/upload", {
      method: "POST",
      body: JSON.stringify({ filename: file.name, contentType: type }),
    });
    if (!r.ok) {
      setProgress(null);
      return say(r.data.error || "ההעלאה נכשלה", "warn");
    }
    setProgress("מעלים… זה יכול לקחת דקה");
    const { error } = await createBrowserClient().storage.from(r.data.bucket).uploadToSignedUrl(r.data.path, r.data.token, file, { contentType: type });
    setProgress(null);
    if (error) return say("ההעלאה נכשלה", "warn");
    setForm((f) => ({ ...f, video_url: r.data.publicUrl }));
    say("הסרטון הועלה");
  }

  async function save() {
    if (form.title.trim().length < 2) return say("חסרה כותרת", "warn");
    setBusy(true);
    const r = await api<{ asset: AdminAsset }>("/api/os/admin/assets", {
      method: "POST",
      body: JSON.stringify({
        ...form,
        summary: form.summary || undefined,
        body: form.body || undefined,
        category: form.category || undefined,
        href: form.href || undefined,
        video_url: form.video_url || undefined,
      }),
    });
    setBusy(false);
    if (!r.ok) return say(r.data.error || "השמירה נכשלה", "warn");
    setForm({ ...EMPTY_FORM, kind: form.kind, access: form.access });
    say("נשמר ומופיע בספרייה");
    void load();
  }

  async function togglePublish(a: AdminAsset) {
    const r = await api("/api/os/admin/assets", { method: "PATCH", body: JSON.stringify({ id: a.id, published: !a.published }) });
    if (!r.ok) return say("העדכון נכשל", "warn");
    void load();
  }

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <section className="os-panel rounded-[24px] p-4 sm:p-5">
        <h2 className="mb-4 text-[19px] font-extrabold text-white [font-family:var(--font-heebo),sans-serif]">הוספה</h2>
        <div className="space-y-3">
          <div>
            <span className={label}>סוג</span>
            <div className="flex flex-wrap gap-1.5">
              {ASSET_KINDS.map((k) => (
                <button key={k} type="button" onClick={() => setForm({ ...form, kind: k })} className={`h-9 rounded-full px-3.5 text-[12px] font-bold ${form.kind === k ? "bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] text-[#1a0e08] shadow-[0_8px_24px_-12px_rgba(255,122,69,0.85)]" : "border border-white/[0.12] text-white/55"}`}>
                  {KIND_LABELS[k]}
                </button>
              ))}
            </div>
          </div>
          <label className="block"><span className={label}>כותרת</span><input className={input} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength={200} /></label>
          <label className="block"><span className={label}>תקציר</span><input className={input} value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} maxLength={600} /></label>
          <label className="block"><span className={label}>קטגוריה</span><input className={input} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} maxLength={120} placeholder="למשל: קורס אתרים · מודול 3" /></label>
          {form.kind === "video" ? (
            <div>
              <span className={label}>סרטון (MP4 לנגן באתר)</span>
              <div className="flex flex-wrap items-center gap-2">
                <label className={`${ghost} cursor-pointer`}>
                  <Upload className="size-3.5" /> העלאת קובץ
                  <input type="file" accept="video/mp4,video/webm,video/quicktime" className="hidden" onChange={(e) => e.target.files?.[0] && void upload(e.target.files[0])} />
                </label>
                {progress && <span className="text-[12px] text-white/50">{progress}</span>}
              </div>
              <input className={`${input} mt-2`} dir="ltr" value={form.video_url} onChange={(e) => setForm({ ...form, video_url: e.target.value })} placeholder="https://…mp4" />
            </div>
          ) : (
            <label className="block">
              <span className={label}>הטקסט להעתקה (נשאר מוסתר באתר)</span>
              <textarea className={`${input} min-h-[140px] resize-y`} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
            </label>
          )}
          <label className="block"><span className={label}>קישור מקור (לא חובה)</span><input className={input} dir="ltr" value={form.href} onChange={(e) => setForm({ ...form, href: e.target.value })} placeholder="https://" /></label>
          <div><span className={label}>סוגי פרויקט</span><Toggle all={PROJECT_TYPES} value={form.project_types} onChange={(v) => setForm({ ...form, project_types: v })} labels={PROJECT_TYPE_LABELS} /></div>
          <div><span className={label}>שלבי עבודה</span><Toggle all={WORK_STAGES} value={form.stages} onChange={(v) => setForm({ ...form, stages: v })} labels={STAGE_LABELS} /></div>
          <div>
            <span className={label}>רמת גישה</span>
            <div className="flex flex-wrap gap-1.5">
              {ACCESS_TIERS.map((t) => (
                <button key={t} type="button" onClick={() => setForm({ ...form, access: t })} className={`h-9 rounded-full px-3.5 text-[12px] font-bold ${form.access === t ? "bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] text-[#1a0e08] shadow-[0_8px_24px_-12px_rgba(255,122,69,0.85)]" : "border border-white/[0.12] text-white/55"}`}>
                  {TIER_LABELS[t]}
                </button>
              ))}
            </div>
          </div>
          <button type="button" disabled={busy} onClick={() => void save()} className={`${btn} w-full`}>
            <Plus className="size-4" /> {busy ? "שומרים…" : "שמירה לספרייה"}
          </button>
        </div>
      </section>

      <section className="min-w-0">
        <h2 className="mb-4 text-[19px] font-extrabold text-white [font-family:var(--font-heebo),sans-serif]">מה נוסף ({rows?.length ?? "…"})</h2>
        {err ? (
          <p className="rounded-xl bg-[#ff7a45]/10 p-4 text-[13px] text-[#ffb35c]">{err}</p>
        ) : (
          <div className="space-y-2">
            {rows?.map((a) => (
              <div key={a.id} className="academy-card flex items-center gap-3 rounded-2xl border border-white/[0.08] bg-gradient-to-b from-[#16120f] to-[#0c0a09] px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold text-white">{a.title}</p>
                  <p className="text-[11px] text-white/40">
                    {KIND_LABELS[a.kind]} · {TIER_LABELS[a.access]} · {a.project_types.map((p) => PROJECT_TYPE_LABELS[p]).join(", ") || "סיווג אוטומטי"}
                  </p>
                </div>
                <button type="button" onClick={() => void togglePublish(a)} className={ghost} aria-label={a.published ? "הסתרה" : "פרסום"}>
                  {a.published ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
                  {a.published ? "מפורסם" : "מוסתר"}
                </button>
              </div>
            ))}
            {rows?.length === 0 && <p className="text-[13px] text-white/40">עוד לא נוסף כלום.</p>}
          </div>
        )}
      </section>
    </div>
  );
}

function Picker({ kind, value, onPick }: { kind: "video" | "asset"; value: ClientAsset | null; onPick: (a: ClientAsset | null) => void }) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<ClientAsset[]>([]);
  useEffect(() => {
    if (q.trim().length < 2) return;
    const t = window.setTimeout(async () => {
      const p = new URLSearchParams({ q: q.trim(), limit: "8" });
      if (kind === "video") p.set("kind", "video");
      const r = await api<{ items: ClientAsset[] }>(`/api/os/library?${p.toString()}`);
      if (r.ok) setHits(kind === "video" ? r.data.items : r.data.items.filter((i) => i.kind !== "video"));
    }, 250);
    return () => window.clearTimeout(t);
  }, [q, kind]);

  if (value) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-white/25 bg-white/[0.05] px-3 py-2.5">
        <Check className="size-4 text-white" />
        <span className="min-w-0 flex-1 truncate text-[14px] text-white">{value.title}</span>
        <button type="button" className={ghost} onClick={() => onPick(null)}>החלפה</button>
      </div>
    );
  }
  return (
    <div>
      <input className={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder={kind === "video" ? "חיפוש שיעור / סרטון…" : "חיפוש פורמט / סקיל…"} />
      {q.trim().length >= 2 && hits.length > 0 && (
        <div className="mt-2 max-h-60 space-y-1 overflow-y-auto rounded-xl border border-white/[0.08] bg-gradient-to-b from-[#16120f] to-[#0c0a09] p-1.5">
          {hits.map((h) => (
            <button key={h.id} type="button" onClick={() => onPick(h)} className="block w-full truncate rounded-lg px-3 py-2 text-right text-[13px] text-white/75 hover:bg-white/[0.06]">
              {h.title} <span className="text-white/35">· {h.category}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function LinksPanel({ say }: { say: (m: string, t?: "ok" | "warn") => void }) {
  const [video, setVideo] = useState<ClientAsset | null>(null);
  const [asset, setAsset] = useState<ClientAsset | null>(null);
  const [linked, setLinked] = useState<ClientAsset[]>([]);

  const refresh = useCallback(async (v: ClientAsset) => {
    const r = await api<{ related: ClientAsset[] }>(`/api/os/asset/${encodeURIComponent(v.id)}`);
    if (r.ok) setLinked(r.data.related);
  }, []);

  async function link() {
    if (!video || !asset) return;
    const r = await api("/api/os/admin/links", { method: "POST", body: JSON.stringify({ video_id: video.id, asset_id: asset.id }) });
    if (!r.ok) return say(r.data.error || "החיבור נכשל", "warn");
    say("חובר");
    setAsset(null);
    void refresh(video);
  }

  async function unlink(a: ClientAsset) {
    if (!video) return;
    const p = new URLSearchParams({ video_id: video.id, asset_id: a.id });
    const r = await api(`/api/os/admin/links?${p.toString()}`, { method: "DELETE" });
    if (!r.ok) return say(r.data.error || "ההסרה נכשלה", "warn");
    void refresh(video);
  }

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <section className="space-y-4 os-panel rounded-[24px] p-4 sm:p-5">
        <div><span className={label}>1. השיעור / הסרטון</span><Picker kind="video" value={video} onPick={(v) => { setVideo(v); setLinked([]); if (v) void refresh(v); }} /></div>
        <div><span className={label}>2. הפורמט או הסקיל שצמוד אליו</span><Picker kind="asset" value={asset} onPick={setAsset} /></div>
        <button type="button" disabled={!video || !asset} onClick={() => void link()} className={`${btn} w-full`}>
          <Link2 className="size-4" /> חיבור
        </button>
      </section>
      <section>
        <h3 className="mb-3 text-[16px] font-extrabold text-white [font-family:var(--font-heebo),sans-serif]">מחובר לשיעור {video ? `«${video.title}»` : ""}</h3>
        <div className="space-y-2">
          {linked.map((a) => (
            <div key={a.id} className="flex items-center gap-2 rounded-xl border border-white/[0.08] px-3 py-2.5">
              <span className="min-w-0 flex-1 truncate text-[13px] text-white/80">{a.title}</span>
              <button type="button" className={ghost} onClick={() => void unlink(a)}>ניתוק</button>
            </div>
          ))}
          {video && linked.length === 0 && <p className="text-[13px] text-white/40">אין חיבורים עדיין.</p>}
        </div>
        <p className="mt-4 text-[12px] text-white/35 [font-family:var(--font-heebo),sans-serif]">
          חיבורים אוטומטיים לפי נושא מופיעים גם הם; ניתוק פועל רק על חיבורים שנוספו כאן.
        </p>
      </section>
    </div>
  );
}

type CodeRow = { code_hash: string; label: string | null; tier: "course" | "pro"; duration_days: number | null; max_uses: number; uses: number; expires_at: string | null; active: boolean; created_at: string };

function CodesPanel({ say }: { say: (m: string, t?: "ok" | "warn") => void }) {
  const [rows, setRows] = useState<CodeRow[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [tier, setTier] = useState<"course" | "pro">("course");
  const [codeLabel, setCodeLabel] = useState("");
  const [uses, setUses] = useState(1);
  const [days, setDays] = useState<string>("");
  const [fresh, setFresh] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await api<{ codes: CodeRow[] }>("/api/os/admin/codes");
    if (!r.ok) return setErr(r.data.error || "שגיאה");
    setErr(null);
    setRows(r.data.codes);
  }, []);
  useEffect(() => {
    const id = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(id);
  }, [load]);

  async function create() {
    const r = await api<{ code: string }>("/api/os/admin/codes", {
      method: "POST",
      body: JSON.stringify({ tier, label: codeLabel || undefined, max_uses: uses, duration_days: days ? Number(days) : null }),
    });
    if (!r.ok) return say(r.data.error || "היצירה נכשלה", "warn");
    setFresh(r.data.code);
    void load();
  }

  async function toggle(c: CodeRow) {
    const r = await api("/api/os/admin/codes", { method: "PATCH", body: JSON.stringify({ code_hash: c.code_hash, active: !c.active }) });
    if (r.ok) void load();
  }

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <section className="space-y-3 os-panel rounded-[24px] p-4 sm:p-5">
        <div className="flex gap-1.5">
          {(["course", "pro"] as const).map((t) => (
            <button key={t} type="button" onClick={() => setTier(t)} className={`h-9 rounded-full px-4 text-[12px] font-bold ${tier === t ? "bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] text-[#1a0e08] shadow-[0_8px_24px_-12px_rgba(255,122,69,0.85)]" : "border border-white/[0.12] text-white/55"}`}>{TIER_LABELS[t]}</button>
          ))}
        </div>
        <label className="block"><span className={label}>תיאור (למשל: מחזור ינואר)</span><input className={input} value={codeLabel} onChange={(e) => setCodeLabel(e.target.value)} maxLength={80} /></label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block"><span className={label}>מספר מימושים</span><input type="number" min={1} max={1000} className={input} value={uses} onChange={(e) => setUses(Math.max(1, Number(e.target.value) || 1))} /></label>
          <label className="block"><span className={label}>ימי גישה (ריק = ללא הגבלה)</span><input type="number" min={1} className={input} value={days} onChange={(e) => setDays(e.target.value)} /></label>
        </div>
        <button type="button" onClick={() => void create()} className={`${btn} w-full`}><KeyRound className="size-4" /> יצירת קוד</button>
        {fresh && (
          <div className="rounded-xl border border-[#d4af7a]/35 bg-[#d4af7a]/10 p-3">
            <p className="text-[12px] text-[#f0d9a8]/80">הקוד מוצג פעם אחת בלבד:</p>
            <div className="mt-1 flex items-center gap-2">
              <code className="flex-1 font-mono text-[16px] font-bold tracking-wider text-[#f0d9a8]" dir="ltr">{fresh}</code>
              <button type="button" className={ghost} onClick={async () => {
                const ok = await copyPlainText(fresh);
                say(ok ? "הועתק" : "ההעתקה נחסמה", ok ? "ok" : "warn");
              }}><Copy className="size-3.5" /> העתקה</button>
            </div>
          </div>
        )}
      </section>
      <section className="min-w-0">
        {err ? <p className="rounded-xl bg-[#ff7a45]/10 p-4 text-[13px] text-[#ffb35c]">{err}</p> : (
          <div className="space-y-2">
            {rows?.map((c) => (
              <div key={c.code_hash} className="flex items-center gap-3 rounded-xl border border-white/[0.08] px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold text-white">{c.label || "קוד"} · {TIER_LABELS[c.tier]}</p>
                  <p className="text-[11px] text-white/40">{c.uses}/{c.max_uses} מימושים{c.duration_days ? ` · ${c.duration_days} ימים` : ""}</p>
                </div>
                <button type="button" className={ghost} onClick={() => void toggle(c)}>{c.active ? "פעיל" : "כבוי"}</button>
              </div>
            ))}
            {rows?.length === 0 && <p className="text-[13px] text-white/40">אין קודים עדיין.</p>}
          </div>
        )}
      </section>
    </div>
  );
}

type TierRow = { user_id: string; email: string | null; tier: AccessTier; source: string; expires_at: string | null; note: string | null };

function TiersPanel({ say }: { say: (m: string, t?: "ok" | "warn") => void }) {
  const [rows, setRows] = useState<TierRow[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [tier, setTier] = useState<"free" | "course" | "pro">("course");
  const [note, setNote] = useState("");

  const load = useCallback(async () => {
    const r = await api<{ tiers: TierRow[] }>("/api/os/admin/tiers");
    if (!r.ok) return setErr(r.data.error || "שגיאה");
    setErr(null);
    setRows(r.data.tiers);
  }, []);
  useEffect(() => {
    const id = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(id);
  }, [load]);

  async function save() {
    const r = await api("/api/os/admin/tiers", { method: "POST", body: JSON.stringify({ email, tier, note: note || undefined }) });
    if (!r.ok) return say(r.data.error || "השמירה נכשלה", "warn");
    say("המסלול עודכן");
    setEmail("");
    setNote("");
    void load();
  }

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <section className="space-y-3 os-panel rounded-[24px] p-4 sm:p-5">
        <label className="block"><span className={label}>אימייל התלמיד</span><input className={input} dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="student@example.com" /></label>
        <div className="flex gap-1.5">
          {(["free", "course", "pro"] as const).map((t) => (
            <button key={t} type="button" onClick={() => setTier(t)} className={`h-9 rounded-full px-4 text-[12px] font-bold ${tier === t ? "bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] text-[#1a0e08] shadow-[0_8px_24px_-12px_rgba(255,122,69,0.85)]" : "border border-white/[0.12] text-white/55"}`}>{TIER_LABELS[t]}</button>
          ))}
        </div>
        <label className="block"><span className={label}>הערה</span><input className={input} value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} /></label>
        <button type="button" onClick={() => void save()} className={`${btn} w-full`}><Users className="size-4" /> עדכון מסלול</button>
        <p className="text-[12px] text-white/35 [font-family:var(--font-heebo),sans-serif]">התלמיד צריך להתחבר פעם אחת לפני שאפשר לשייך לו מסלול.</p>
      </section>
      <section className="min-w-0">
        {err ? <p className="rounded-xl bg-[#ff7a45]/10 p-4 text-[13px] text-[#ffb35c]">{err}</p> : (
          <div className="space-y-2">
            {rows?.map((t) => (
              <div key={t.user_id} className="flex items-center gap-3 rounded-xl border border-white/[0.08] px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold text-white" dir="ltr">{t.email || t.user_id.slice(0, 8)}</p>
                  <p className="text-[11px] text-white/40">{TIER_LABELS[t.tier]} · {t.source}{t.expires_at ? ` · עד ${new Date(t.expires_at).toLocaleDateString("he-IL")}` : ""}</p>
                </div>
              </div>
            ))}
            {rows?.length === 0 && <p className="text-[13px] text-white/40">אין עדיין תלמידים עם מסלול.</p>}
          </div>
        )}
      </section>
    </div>
  );
}
