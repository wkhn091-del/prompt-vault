"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Copy, Download, Globe, Palette, Plus, Sparkles, Star, Trash2, Wand2 } from "lucide-react";
import { authFetch } from "@/lib/auth-fetch";
import {
  ACTIVE_BRAND_KEY,
  BRAND_CHANGED,
  brandCss,
  brandKitSchema,
  brandMarkdown,
  COLOR_ROLE_LABELS,
  COLOR_ROLES,
  contrastIssues,
  HEBREW_FONTS,
  MOTION,
  onPrimary,
  RADIUS_PX,
  slugName,
  STARTER_KIT,
  type BrandKit,
  type BrandKitRow,
} from "@/lib/omek/brand/kit";
import { brandFont } from "./brand-fonts";
import { copyPlainText } from "./protected-copy";
import { OsHero, OsShell } from "./OsShell";
import { OsToast } from "./OsToast";


const F = "[font-family:var(--font-heebo),sans-serif]";
const field = `w-full rounded-xl border border-[#ff7a45]/20 bg-black/55 px-3 py-2 text-[16px] text-white outline-none transition placeholder:text-white/25 focus:border-[#ff7a45]/50 sm:text-[14px] ${F}`;
const btn = `inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] px-4 text-[13px] font-bold text-[#1a0e08] shadow-[0_8px_24px_-12px_rgba(255,122,69,0.85)] transition hover:brightness-110 disabled:opacity-50 ${F}`;
const ghost = `inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/[0.14] px-3.5 text-[13px] font-semibold text-white/75 transition hover:border-[#ff7a45]/40 hover:text-white disabled:opacity-40 ${F}`;

type Data = { signedIn: boolean; ready: boolean; kits: BrandKitRow[]; limit: number };

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const lines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);

/** /brand: the user's brand kits, made by the AI or by hand, used by every format and skill. */
export function BrandApp() {
  const [data, setData] = useState<Data | null>(null);
  const [kit, setKit] = useState<BrandKit>(STARTER_KIT);
  const [editId, setEditId] = useState<string | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const [from, setFrom] = useState<"description" | "site">("description");
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState<"gen" | "save" | null>(null);
  const [toast, setToast] = useState<{ m: string; t: "ok" | "warn" } | null>(null);
  const [copied, setCopied] = useState(false);
  const say = (m: string, t: "ok" | "warn" = "ok") => setToast({ m, t });

  const load = useCallback(async () => {
    try {
      const r = await authFetch("/api/os/brand", { cache: "no-store" });
      if (r.ok) setData((await r.json()) as Data);
    } catch {
      /* offline: the editor still works */
    }
  }, []);
  useEffect(() => {
    const id = window.setTimeout(() => {
      setActive(window.localStorage.getItem(ACTIVE_BRAND_KEY));
      void load();
    }, 0);
    return () => window.clearTimeout(id);
  }, [load]);

  const issues = useMemo(() => contrastIssues(kit), [kit]);
  const valid = brandKitSchema.safeParse(kit).success;
  const set = <K extends keyof BrandKit>(k: K, v: BrandKit[K]) => setKit((p) => ({ ...p, [k]: v }));

  async function generate() {
    setBusy("gen");
    try {
      const body = from === "site" ? { url: prompt.trim() } : { description: prompt.trim() };
      const r = await authFetch("/api/os/brand/generate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const d = (await r.json().catch(() => ({}))) as { kit?: BrandKit; message?: string; fromSite?: string | null };
      if (!r.ok || !d.kit) return say(d.message || "לא הצלחתי ליצור ערכה. נסו שוב.", "warn");
      setKit(d.kit);
      setEditId(null);
      say(d.fromSite ? `נוצרה ערכה לפי ${d.fromSite}. אפשר לערוך ולשמור.` : "נוצרה ערכה. אפשר לערוך ולשמור.");
    } catch {
      say("אין חיבור כרגע", "warn");
    } finally {
      setBusy(null);
    }
  }

  async function save() {
    setBusy("save");
    try {
      const r = await authFetch("/api/os/brand", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: editId ?? undefined, kit }) });
      const d = (await r.json().catch(() => ({}))) as { id?: string; message?: string };
      if (!r.ok || !d.id) return say(d.message || "השמירה נכשלה", "warn");
      setEditId(d.id);
      if (!active) activate(d.id);
      say("הערכה נשמרה");
      void load();
    } catch {
      say("אין חיבור כרגע", "warn");
    } finally {
      setBusy(null);
    }
  }

  function activate(id: string | null) {
    if (id) window.localStorage.setItem(ACTIVE_BRAND_KEY, id);
    else window.localStorage.removeItem(ACTIVE_BRAND_KEY);
    setActive(id);
    window.dispatchEvent(new Event(BRAND_CHANGED));
  }

  async function remove(id: string) {
    const r = await authFetch(`/api/os/brand?id=${id}`, { method: "DELETE" });
    if (!r.ok) return say("המחיקה נכשלה", "warn");
    if (active === id) activate(null);
    if (editId === id) {
      setEditId(null);
      setKit(STARTER_KIT);
    }
    void load();
  }

  const r = RADIUS_PX[kit.radius];
  const m = MOTION[kit.motion];
  const c = kit.colors;
  const md = brandMarkdown(kit);
  const file = slugName(kit.logoText || kit.name);

  return (
    <OsShell active="brand">
      <OsHero
        eyebrow="ערכת מותג"
        title="המותג שלך, בכל פורמט"
        sub="צבעים עם תפקידים, גופנים, צורה, תנועה וטון. בוחרים ערכה פעם אחת, והאדריכל ובונה הסקילים כותבים לפיה כל פורמט, סקיל וקוד."
      />

      <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_420px]" dir="rtl">
        <div className="min-w-0 space-y-6">
          {/* Create */}
          <section className="os-panel rounded-[24px] p-4 sm:p-6">
            <p className={`text-[12px] font-bold tracking-[0.16em] text-[#ffb35c] ${F}`}>יצירה מהירה</p>
            <h2 className={`mt-1 text-[20px] font-extrabold text-white ${F}`}>ה-AI בונה ערכה, ואתם מכוונים</h2>
            <div className="mt-3 flex w-fit rounded-xl border border-white/[0.1] bg-black/40 p-1">
              {(["description", "site"] as const).map((k) => (
                <button key={k} type="button" onClick={() => setFrom(k)} className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-[12px] font-bold ${F} ${from === k ? "bg-white text-black" : "text-white/55"}`}>
                  {k === "description" ? <Sparkles className="size-3.5" /> : <Globe className="size-3.5" />}
                  {k === "description" ? "מתיאור" : "מאתר קיים"}
                </button>
              ))}
            </div>
            {from === "description" ? (
              <textarea className={`${field} mt-3 min-h-[84px] resize-y`} value={prompt} onChange={(e) => setPrompt(e.target.value)} maxLength={1200} placeholder="למשל: מספרה יוקרתית לגברים בטבריה, קהל 25–45, אווירה של שחור, זהב ועור" />
            ) : (
              <input className={`${field} mt-3`} dir="ltr" value={prompt} onChange={(e) => setPrompt(e.target.value)} maxLength={500} placeholder="https://example.co.il או https://github.com/owner/repo" />
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className={btn} disabled={busy !== null || !prompt.trim() || !data?.signedIn} onClick={() => void generate()}>
                <Wand2 className="size-4" /> {busy === "gen" ? "יוצר ערכה…" : "ליצור עם AI"}
              </button>
              <button type="button" className={ghost} onClick={() => { setKit(STARTER_KIT); setEditId(null); }}>
                <Plus className="size-4" /> להתחיל ידנית
              </button>
            </div>
            {data && !data.signedIn && <p className={`mt-3 text-[12px] text-[#ffd9a3] ${F}`}>צריך להתחבר כדי ליצור ולשמור ערכות.</p>}
          </section>

          {/* Editor */}
          <section className="os-panel space-y-5 rounded-[24px] p-4 sm:p-6">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className={`text-[12px] text-white/50 ${F}`}>
                שם המותג
                <input className={`${field} mt-1`} value={kit.name} maxLength={80} onChange={(e) => set("name", e.target.value)} />
              </label>
              <label className={`text-[12px] text-white/50 ${F}`}>
                טקסט הלוגו
                <input className={`${field} mt-1`} value={kit.logoText} maxLength={40} onChange={(e) => set("logoText", e.target.value)} />
              </label>
              <label className={`text-[12px] text-white/50 sm:col-span-2 ${F}`}>
                משפט מפתח
                <input className={`${field} mt-1`} value={kit.tagline} maxLength={160} onChange={(e) => set("tagline", e.target.value)} />
              </label>
              <label className={`text-[12px] text-white/50 ${F}`}>
                העסק
                <input className={`${field} mt-1`} value={kit.business} maxLength={200} onChange={(e) => set("business", e.target.value)} />
              </label>
              <label className={`text-[12px] text-white/50 ${F}`}>
                קהל
                <input className={`${field} mt-1`} value={kit.audience} maxLength={300} onChange={(e) => set("audience", e.target.value)} />
              </label>
            </div>

            <div>
              <p className={`mb-2 text-[13px] font-bold text-white ${F}`}>צבעים</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {COLOR_ROLES.map((role) => (
                  <label key={role} className="flex items-center gap-2 rounded-xl border border-white/[0.07] bg-black/30 p-2">
                    <input type="color" value={kit.colors[role]} onChange={(e) => set("colors", { ...kit.colors, [role]: e.target.value })} className="size-9 shrink-0 cursor-pointer rounded-lg border-0 bg-transparent" aria-label={COLOR_ROLE_LABELS[role]} />
                    <span className={`min-w-0 flex-1 text-[12px] text-white/70 ${F}`}>{COLOR_ROLE_LABELS[role]}</span>
                    <input dir="ltr" value={kit.colors[role]} maxLength={7} onChange={(e) => set("colors", { ...kit.colors, [role]: e.target.value })} className="w-[84px] rounded-lg border border-white/10 bg-black/50 px-2 py-1 font-mono text-[12px] text-white/80 outline-none focus:border-[#ff7a45]/50" />
                  </label>
                ))}
              </div>
              {issues.length > 0 && (
                <ul className={`mt-3 space-y-1 rounded-xl border border-[#ffb35c]/25 bg-[#ff7a45]/[0.06] px-3 py-2 text-[12px] text-[#ffd9a3] ${F}`}>
                  {issues.map((i) => <li key={i}>• {i}</li>)}
                </ul>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {(["display", "body"] as const).map((k) => (
                <label key={k} className={`text-[12px] text-white/50 ${F}`}>
                  {k === "display" ? "גופן כותרות" : "גופן טקסט"}
                  <select className={`${field} mt-1`} value={kit.fonts[k]} onChange={(e) => set("fonts", { ...kit.fonts, [k]: e.target.value })}>
                    {HEBREW_FONTS.map((f) => <option key={f} value={f}>{f}</option>)}
                  </select>
                </label>
              ))}
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              {([
                ["radius", "פינות", { sharp: "חדות", soft: "רכות", round: "עגולות" }],
                ["motion", "תנועה", { calm: "רגועה", lively: "תוססת", cinematic: "קולנועית" }],
                ["mode", "מצב", { light: "בהיר", dark: "כהה" }],
              ] as const).map(([key, label, opts]) => (
                <div key={key}>
                  <p className={`mb-1 text-[12px] text-white/50 ${F}`}>{label}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(opts).map(([v, l]) => (
                      <button key={v} type="button" onClick={() => set(key, v as never)} className={`rounded-lg px-3 py-1.5 text-[12px] font-semibold ${F} ${kit[key] === v ? "bg-white text-black" : "border border-white/10 text-white/60"}`}>
                        {l}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className={`text-[12px] text-white/50 ${F}`}>
                טון (מופרד בפסיקים)
                <input className={`${field} mt-1`} value={kit.voice.tone.join(", ")} onChange={(e) => set("voice", { ...kit.voice, tone: e.target.value.split(",").map((x) => x.trim()).filter(Boolean).slice(0, 5) })} />
              </label>
              <label className={`text-[12px] text-white/50 ${F}`}>
                פנייה לקורא
                <select className={`${field} mt-1`} value={kit.voice.address} onChange={(e) => set("voice", { ...kit.voice, address: e.target.value as BrandKit["voice"]["address"] })}>
                  <option value="you-plural">רבים (אתם)</option>
                  <option value="you-female">נקבה (את)</option>
                  <option value="you-male">זכר (אתה)</option>
                  <option value="neutral">ניטרלי</option>
                </select>
              </label>
              <label className={`text-[12px] text-white/50 ${F}`}>
                משפטים בקול של המותג (שורה לכל משפט)
                <textarea className={`${field} mt-1 min-h-[84px]`} value={kit.voice.sample.join("\n")} onChange={(e) => set("voice", { ...kit.voice, sample: lines(e.target.value).slice(0, 5) })} />
              </label>
              <label className={`text-[12px] text-white/50 ${F}`}>
                מה המותג אף פעם לא עושה (שורה לכל אחד)
                <textarea className={`${field} mt-1 min-h-[84px]`} value={kit.voice.avoid.join("\n")} onChange={(e) => set("voice", { ...kit.voice, avoid: lines(e.target.value).slice(0, 8) })} />
              </label>
            </div>

            <div className="flex flex-wrap gap-2 border-t border-white/[0.06] pt-4">
              <button type="button" className={btn} disabled={!valid || busy !== null || !data?.signedIn} onClick={() => void save()}>
                <Check className="size-4" /> {busy === "save" ? "שומר…" : editId ? "שמירת השינויים" : "שמירת הערכה"}
              </button>
              <button type="button" className={ghost} onClick={() => void copyPlainText(md).then((ok) => { if (ok) { setCopied(true); window.setTimeout(() => setCopied(false), 1500); } })}>
                {copied ? <Check className="size-4" /> : <Copy className="size-4" />} BRAND.md
              </button>
              <button type="button" className={ghost} onClick={() => download("BRAND.md", md, "text/markdown;charset=utf-8")}>
                <Download className="size-4" /> BRAND.md
              </button>
              <button type="button" className={ghost} onClick={() => download(`${file}.css`, brandCss(kit), "text/css;charset=utf-8")}>
                <Download className="size-4" /> brand.css
              </button>
              <button type="button" className={ghost} onClick={() => download(`${file}.json`, JSON.stringify(kit, null, 2), "application/json")}>
                <Download className="size-4" /> JSON
              </button>
            </div>
            {!valid && <p className={`text-[12px] text-[#ffd9a3] ${F}`}>יש שדה לא תקין: כל צבע בפורמט #RRGGBB, ושם המותג לא ריק.</p>}
          </section>
        </div>

        {/* Preview + saved kits */}
        <aside className="min-w-0 space-y-6 xl:sticky xl:top-24 xl:self-start">
          <section className="overflow-hidden rounded-[24px] border border-white/[0.08]" style={{ background: c.background, color: c.text, fontFamily: brandFont(kit.fonts.body) }} dir="rtl" aria-label="תצוגה מקדימה של המותג">
            <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: `1px solid ${c.muted}33` }}>
              <span style={{ fontFamily: brandFont(kit.fonts.display, "serif"), fontWeight: 700, fontSize: 20 }}>{kit.logoText || kit.name}</span>
              <span style={{ fontSize: 12, color: c.muted }}>שירותים · עלינו · צור קשר</span>
            </div>
            <div className="px-5 pb-6 pt-7">
              <p style={{ fontSize: 12, color: c.accent, fontWeight: 600 }}>{kit.business || "[העסק]"}</p>
              <h3 style={{ fontFamily: brandFont(kit.fonts.display, "serif"), fontSize: 30, lineHeight: 1.15, fontWeight: 700, marginTop: 6 }}>{kit.tagline || "כותרת שמדברת בשפה של הלקוח"}</h3>
              <p style={{ color: c.muted, fontSize: 14, lineHeight: 1.7, marginTop: 10 }}>{kit.voice.sample[0] || "משפט שני שמסביר בדיוק מה מקבלים, למי, ומה הצעד הבא."}</p>
              <div className="mt-5 flex flex-wrap gap-2">
                <span className="os-brand-btn" style={{ background: c.primary, color: onPrimary(kit), borderRadius: r.md, padding: "11px 20px", fontWeight: 700, fontSize: 14, transition: `transform ${m.base}ms ${m.ease}` }}>קביעת תור</span>
                <span style={{ border: `1px solid ${c.text}33`, borderRadius: r.md, padding: "10px 18px", fontSize: 14 }}>וואטסאפ</span>
              </div>
              <div className="mt-6 grid grid-cols-2 gap-3">
                {["מה מקבלים", "איך זה עובד"].map((t, i) => (
                  <div key={t} style={{ background: c.surface, borderRadius: r.lg, padding: 14, boxShadow: kit.mode === "dark" ? "none" : "0 10px 30px -18px rgba(0,0,0,.35)", border: `1px solid ${c.muted}22` }}>
                    <span style={{ display: "inline-block", width: 26, height: 4, borderRadius: 4, background: i ? c.accent : c.primary }} />
                    <p style={{ fontFamily: brandFont(kit.fonts.display, "serif"), fontWeight: 700, marginTop: 8 }}>{t}</p>
                    <p style={{ fontSize: 12, color: c.muted, marginTop: 4 }}>[פרט קצר ואמיתי]</p>
                  </div>
                ))}
              </div>
              <div className="mt-5 flex gap-1.5">
                {COLOR_ROLES.map((role) => <span key={role} title={`${COLOR_ROLE_LABELS[role]} ${c[role]}`} style={{ background: c[role], width: 22, height: 22, borderRadius: 6, border: `1px solid ${c.text}22` }} />)}
              </div>
            </div>
          </section>

          <section className="os-panel rounded-[24px] p-4">
            <div className="flex items-center justify-between">
              <p className={`text-[13px] font-bold text-white ${F}`}>הערכות שלי</p>
              {data && <p className={`text-[11px] text-white/40 ${F}`}>{data.kits.length} מתוך {data.limit}</p>}
            </div>
            {!data?.kits.length ? (
              <p className={`mt-2 text-[12px] leading-relaxed text-white/45 ${F}`}>עוד אין ערכות שמורות. הערכה הראשונה שתשמרו תהיה גם הפעילה.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {data.kits.map((k) => (
                  <li key={k.id} className={`flex items-center gap-2 rounded-xl border p-2 ${editId === k.id ? "border-[#ff7a45]/45 bg-[#ff7a45]/[0.06]" : "border-white/[0.07] bg-black/25"}`}>
                    <span className="flex shrink-0 gap-0.5">
                      {(["primary", "accent", "background"] as const).map((role) => <span key={role} className="size-4 rounded" style={{ background: k.kit.colors[role] }} />)}
                    </span>
                    <button type="button" onClick={() => { setKit(k.kit); setEditId(k.id); }} className={`min-w-0 flex-1 truncate text-start text-[13px] font-semibold text-white/85 ${F}`}>
                      {k.name}
                    </button>
                    <button type="button" onClick={() => activate(active === k.id ? null : k.id)} className={`inline-flex h-8 items-center gap-1 rounded-lg px-2 text-[11px] font-bold ${F} ${active === k.id ? "bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] text-[#1a0e08]" : "border border-white/10 text-white/55"}`} title="המותג שהאדריכל ובונה הסקילים משתמשים בו">
                      <Star className="size-3.5" /> {active === k.id ? "פעיל" : "להפעיל"}
                    </button>
                    <button type="button" onClick={() => void remove(k.id)} aria-label={`מחיקת ${k.name}`} className="inline-flex size-8 items-center justify-center rounded-lg text-white/35 hover:bg-white/10 hover:text-white">
                      <Trash2 className="size-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <p className={`mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-white/40 ${F}`}>
              <Palette className="mt-0.5 size-3.5 shrink-0" />
              המותג הפעיל נכנס אוטומטית לכל פורמט במפעל ולכל סקיל בבונה הסקילים, ואפשר להחליף אותו גם מתוך הצ׳אט.
            </p>
          </section>
        </aside>
      </div>
      {toast && <OsToast message={toast.m} tone={toast.t} onDone={() => setToast(null)} />}
    </OsShell>
  );
}
