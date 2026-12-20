"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Copy, Crown, KeyRound, Plug, Trash2 } from "lucide-react";
import { authFetch } from "@/lib/auth-fetch";
import { TIER_LABELS, tierAllows } from "@/lib/omek/taxonomy";
import type { AccessTier } from "@/lib/omek/types";
import { OsHero, OsShell } from "./OsShell";
import { OsToast } from "./OsToast";
import { copyPlainText } from "./protected-copy";
import { UnlockModal } from "./UnlockModal";
import { resetOsViewerCache, useOsViewer } from "./useOsViewer";

const PLANS: { tier: Exclude<AccessTier, "admin">; title: string; tagline: string; perks: string[]; highlight?: boolean }[] = [
  {
    tier: "free",
    title: "טעימה",
    tagline: "להכיר את השיטה",
    perks: ["הספרייה המאוחדת: חיפוש ותצוגה", "יסודות, איך כותבים פרומפט ופורמט בסיסי", "שאלון אפיון פרימיום", "טעימה מהמפעל לדף נחיתה"],
  },
  {
    tier: "course",
    title: "קורס",
    tagline: "לבנות ולמכור את האתר הראשון",
    perks: ["כל מפת הקורס, השיעורים והפורמטים שלו", "79 סקריפטי השיטה וחבילות הסקילים הרשמיות", "המפעל: דף נחיתה, אתר עסקי ומכירות", "שער \"מוכן למכור\", מבחן ותעודה", "הצעת מחיר ותסריט שיחה"],
  },
  {
    tier: "pro",
    title: "Pro",
    tagline: "המערכת המלאה של הסטודיו",
    highlight: true,
    perks: ["המפעל המלא: משחקים, תלת־ממד, אפליקציות, סוכנים, וידאו ורילס", "כל ספריית הסקילים ו־38 הפורמטים המעוצבים", "הסטודיו: דמו מליד, ערכת סגירה ורילס לפני/אחרי", "MCP אישי ל־Cursor ו־Claude Code"],
  },
];

type TokenRow = { id: string; label: string | null; created_at: string; last_used_at: string | null };

/** /upgrade — plans, access-code redemption and personal MCP tokens. */
export function UpgradeApp() {
  const viewer = useOsViewer();
  const [toast, setToast] = useState<{ msg: string; tone: "ok" | "warn" } | null>(null);
  const say = useCallback((msg: string, tone: "ok" | "warn" = "ok") => setToast({ msg, tone }), []);
  const [unlockTier, setUnlockTier] = useState<AccessTier | null>(null);

  return (
    <OsShell accent="upgrade" active="upgrade">
      <div className="min-w-0" dir="rtl">
        <OsHero
          eyebrow="מסלולים · מערכת אחת, שלוש דרכים להיכנס"
          title="המערכת שהסטודיו עובד איתה"
          sub="פורמטים, סקילים, שיעורים, המפעל והסטודיו. ההרשמה למסלולים נפתחת בקרוב, ובינתיים פותחים מסלול עם קוד גישה."
        >
          {viewer.ready && (
            <p className="mt-5 inline-flex items-center gap-2 rounded-full border border-[#ff7a45]/25 bg-[#ff7a45]/[0.07] px-4 py-2 text-[13px] font-semibold text-[#ffb08a] [font-family:var(--font-heebo),sans-serif]">
              <Crown className="size-4" /> המסלול שלך: {TIER_LABELS[viewer.tier]}
            </p>
          )}
        </OsHero>

        <div className="grid gap-4 md:grid-cols-3 md:gap-5 lg:grid-cols-1 xl:grid-cols-3">
          {PLANS.map((p, i) => {
            const current = viewer.ready && viewer.tier === p.tier;
            const owned = viewer.ready && tierAllows(viewer.tier, p.tier);
            return (
              <article
                key={p.tier}
                className={`academy-card os-card relative flex flex-col overflow-hidden rounded-[26px] border p-5 sm:p-6 ${
                  p.highlight
                    ? "border-[#ff7a45]/45 shadow-[0_30px_80px_-40px_rgba(255,122,69,0.7)] xl:-translate-y-2"
                    : "border-white/[0.1]"
                }`}
              >
                {p.highlight && (
                  <>
                    <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_55%_at_85%_0%,rgba(255,122,69,0.2),transparent_62%)]" aria-hidden />
                    <span className="absolute left-5 top-5 rounded-full bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] px-2.5 py-1 text-[10px] font-bold text-[#1a0e08] [font-family:var(--font-heebo),sans-serif]">הכי מלא</span>
                  </>
                )}
                <div className="relative">
                  <p className="flex items-center gap-2 text-[11px] font-semibold text-[#ff9a6c]/90 [font-family:var(--font-heebo),sans-serif]">
                    <span className="os-num size-6 rounded-full font-mono text-[10px]" dir="ltr">{String(i + 1).padStart(2, "0")}</span>
                    מסלול
                  </p>
                  <h2 className="os-title mt-3 text-[32px] font-extrabold [font-family:var(--font-heebo),sans-serif]">{p.title}</h2>
                  <p className="mt-1 text-[14px] text-white/50 [font-family:var(--font-heebo),sans-serif]">{p.tagline}</p>
                  <div className="os-hairline my-5" aria-hidden />
                  <ul className="space-y-2.5">
                    {p.perks.map((x) => (
                      <li key={x} className="flex items-start gap-2 text-[14px] text-white/70 [font-family:var(--font-heebo),sans-serif]">
                        <span className="os-num mt-0.5 size-5 shrink-0 rounded-full"><Check className="size-3" /></span>
                        {x}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="relative mt-auto pt-6">
                  {current ? (
                    <span className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl border border-[#ff7a45]/30 bg-[#ff7a45]/[0.06] text-[14px] font-bold text-[#ffb08a] [font-family:var(--font-heebo),sans-serif]">המסלול הנוכחי</span>
                  ) : owned || p.tier === "free" ? (
                    <span className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl border border-white/10 text-[13px] font-semibold text-white/40 [font-family:var(--font-heebo),sans-serif]">כלול אצלך</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setUnlockTier(p.tier)}
                      className={`inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl text-[14px] font-extrabold transition [font-family:var(--font-heebo),sans-serif] ${
                        p.highlight
                          ? "bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] text-[#1a0e08] shadow-[0_14px_34px_-14px_rgba(255,122,69,0.95)] hover:brightness-110"
                          : "border border-[#ff7a45]/35 bg-[#ff7a45]/[0.06] text-[#ffb08a] hover:bg-[#ff7a45]/[0.12]"
                      }`}
                    >
                      <Crown className="size-4" /> שדרוג למסלול {p.title}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        <div className="mt-12 grid gap-5 xl:grid-cols-2">
          <RedeemBox say={say} />
          <McpTokens pro={viewer.ready && tierAllows(viewer.tier, "pro")} say={say} />
        </div>
      </div>
      <UnlockModal open={unlockTier !== null} onClose={() => setUnlockTier(null)} tier={unlockTier ?? "pro"} />
      <OsToast message={toast?.msg ?? null} tone={toast?.tone} onDone={() => setToast(null)} />
    </OsShell>
  );
}

function RedeemBox({ say }: { say: (m: string, t?: "ok" | "warn") => void }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  async function redeem() {
    if (code.trim().length < 6) return say("הקוד קצר מדי", "warn");
    setBusy(true);
    try {
      const res = await authFetch("/api/os/redeem", { method: "POST", body: JSON.stringify({ code }) });
      const body = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
      if (!res.ok) return say(body.message || body.error || "המימוש נכשל", "warn");
      say(body.message || "המסלול נפתח");
      setCode("");
      resetOsViewerCache();
      window.setTimeout(() => window.location.reload(), 900);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section id="code" className="os-panel scroll-mt-32 rounded-[24px] p-5 sm:p-6">
      <h2 className="flex items-center gap-2 text-[20px] font-extrabold text-white [font-family:var(--font-heebo),sans-serif]">
        <KeyRound className="size-5 text-[#d4af7a]" /> יש לי קוד גישה
      </h2>
      <p className="mt-1 text-[13px] text-white/45 [font-family:var(--font-heebo),sans-serif]">קודים מגיעים אחרי הרשמה לקורס או מהסטודיו.</p>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          dir="ltr"
          maxLength={40}
          placeholder="OMEK-XXXX-XXXX"
          className="min-h-[50px] min-w-0 flex-1 rounded-xl border border-[#ff7a45]/25 bg-black/55 px-5 text-center font-mono text-[16px] tracking-[0.2em] text-[#ffe0a8] outline-none placeholder:text-white/20 focus:border-[#ff7a45]/55 focus:shadow-[0_0_0_3px_rgba(255,122,69,0.12)]"
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => void redeem()}
          className="inline-flex min-h-[50px] items-center justify-center rounded-xl bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] px-7 text-[14px] font-extrabold text-[#1a0e08] shadow-[0_12px_30px_-14px_rgba(255,122,69,0.95)] transition hover:brightness-110 disabled:opacity-60 [font-family:var(--font-heebo),sans-serif]"
        >
          {busy ? "בודקים…" : "מימוש"}
        </button>
      </div>
    </section>
  );
}

function McpTokens({ pro, say }: { pro: boolean; say: (m: string, t?: "ok" | "warn") => void }) {
  const [rows, setRows] = useState<TokenRow[]>([]);
  const [fresh, setFresh] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await authFetch("/api/os/tokens");
    if (!res.ok) return;
    const body = (await res.json()) as { tokens: TokenRow[] };
    setRows(body.tokens ?? []);
  }, []);
  useEffect(() => {
    if (!pro) return;
    const id = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(id);
  }, [pro, load]);

  async function mint() {
    setBusy(true);
    const res = await authFetch("/api/os/tokens", { method: "POST", body: JSON.stringify({ label: "Cursor / Claude Code" }) });
    const body = (await res.json().catch(() => ({}))) as { token?: string; error?: string };
    setBusy(false);
    if (!res.ok || !body.token) return say(body.error || "היצירה נכשלה", "warn");
    setFresh(body.token);
    void load();
  }

  async function revoke(id: string) {
    const res = await authFetch(`/api/os/tokens?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) void load();
  }

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const snippet = fresh
    ? JSON.stringify({ mcpServers: { "prompt-vault": { url: `${origin}/api/mcp`, headers: { Authorization: `Bearer ${fresh}` } } } }, null, 2)
    : "";

  return (
    <section className="os-panel rounded-[24px] p-5 sm:p-6">
      <h2 className="flex items-center gap-2 text-[20px] font-extrabold text-white [font-family:var(--font-heebo),sans-serif]">
        <Plug className="size-5 text-[#ff7a45]" /> MCP אישי
      </h2>
      <p className="mt-1 text-[13px] text-white/45 [font-family:var(--font-heebo),sans-serif]">
        מושכים פורמטים, סקילים וחבילות בנייה ישר לתוך Cursor ו־Claude Code. אפשר גם להתחבר ב־OAuth מעמוד ה־MCP.
      </p>
      {!pro ? (
        <p className="mt-4 rounded-xl bg-[#d4af7a]/10 px-4 py-3 text-[13px] text-[#f0d9a8]/85 [font-family:var(--font-heebo),sans-serif]">טוקן אישי נפתח במסלול Pro.</p>
      ) : (
        <>
          <button
            type="button"
            disabled={busy}
            onClick={() => void mint()}
            className="mt-4 inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] shadow-[0_8px_24px_-12px_rgba(255,122,69,0.85)] px-5 text-[13px] font-extrabold text-[#1a0e08] disabled:opacity-60 [font-family:var(--font-heebo),sans-serif]"
          >
            <Plug className="size-4" /> טוקן חדש
          </button>
          {fresh && (
            <div className="mt-4 rounded-xl border border-[#ff7a45]/30 bg-[#ff7a45]/[0.06] p-3">
              <p className="text-[12px] text-[#ffb35c]/85 [font-family:var(--font-heebo),sans-serif]">הטוקן מוצג פעם אחת. ההגדרה לדוגמה ל־Cursor (mcp.json):</p>
              <pre className="mt-2 max-h-48 overflow-auto rounded-lg bg-black/60 p-3 font-mono text-[11px] text-[#ffb35c]" dir="ltr">{snippet}</pre>
              <button
                type="button"
                onClick={async () => {
                  const ok = await copyPlainText(snippet);
                  say(ok ? "ההגדרה הועתקה" : "ההעתקה נחסמה", ok ? "ok" : "warn");
                }}
                className="mt-2 inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#ff7a45]/30 px-3 text-[12px] font-semibold text-[#ffb35c]"
              >
                <Copy className="size-3.5" /> העתקה
              </button>
            </div>
          )}
          <div className="mt-4 space-y-2">
            {rows.map((t) => (
              <div key={t.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-white/[0.08] bg-black/20 px-3 py-2.5">
                <span className="min-w-0 flex-1 truncate text-[13px] text-white/75">{t.label || "טוקן"}</span>
                <span className="text-[11px] text-white/35">{t.last_used_at ? `שימוש אחרון ${new Date(t.last_used_at).toLocaleDateString("he-IL")}` : "עוד לא בשימוש"}</span>
                <button type="button" onClick={() => void revoke(t.id)} className="inline-flex size-8 items-center justify-center rounded-lg border border-white/[0.12] text-white/50 hover:text-white" aria-label="ביטול טוקן">
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
