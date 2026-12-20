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
      <div className="mx-auto max-w-[1300px] px-4 pb-28 pt-8 sm:px-6 lg:px-10 lg:pt-12" dir="rtl">
        <OsHero accent="upgrade" eyebrow="Omek OS · SiteForge" title="מסלולים" sub="ONE SYSTEM · THREE WAYS IN">
          <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-white/55 [font-family:var(--font-heebo),sans-serif]">
            אותה מערכת שהסטודיו עובד איתה כל יום: פורמטים, סקילים, שיעורים, המפעל והסטודיו. ההרשמה למסלולים נפתחת בקרוב, ובינתיים פותחים מסלול עם קוד גישה.
          </p>
          {viewer.ready && (
            <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-[#d4af7a]/30 bg-[#d4af7a]/10 px-4 py-2 text-[13px] font-semibold text-[#f0d9a8] [font-family:var(--font-heebo),sans-serif]">
              <Crown className="size-4" /> המסלול שלך: {TIER_LABELS[viewer.tier]}
            </p>
          )}
        </OsHero>

        <div className="grid gap-4 md:grid-cols-3">
          {PLANS.map((p) => {
            const current = viewer.ready && viewer.tier === p.tier;
            const owned = viewer.ready && tierAllows(viewer.tier, p.tier);
            return (
              <article
                key={p.tier}
                className={`relative flex flex-col overflow-hidden rounded-[24px] border p-6 ${
                  p.highlight
                    ? "border-[#d4af7a]/45 bg-[linear-gradient(160deg,#1a130b,#0a0807_65%)] shadow-[0_30px_80px_-40px_rgba(212,175,122,0.55)]"
                    : "border-white/[0.09] bg-[#0b0c0a]"
                }`}
              >
                {p.highlight && (
                  <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_50%_at_85%_0%,rgba(240,193,75,0.16),transparent_60%)]" aria-hidden />
                )}
                <div className="relative">
                  <p className={`font-mono text-[10px] uppercase tracking-[0.22em] ${p.highlight ? "text-[#d4af7a]/80" : "text-white/35"} [direction:ltr] [text-align:right]`}>
                    {p.tier}
                  </p>
                  <h2 className={`mt-2 text-[30px] font-extrabold [font-family:var(--font-heebo),sans-serif] ${p.highlight ? "text-[#f0d9a8]" : "text-white"}`}>{p.title}</h2>
                  <p className="text-[14px] text-white/50 [font-family:var(--font-heebo),sans-serif]">{p.tagline}</p>
                  <ul className="mt-5 space-y-2.5">
                    {p.perks.map((x) => (
                      <li key={x} className="flex items-start gap-2 text-[14px] text-white/70 [font-family:var(--font-heebo),sans-serif]">
                        <Check className={`mt-0.5 size-4 shrink-0 ${p.highlight ? "text-[#d4af7a]" : "text-white/45"}`} />
                        {x}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="relative mt-auto pt-6">
                  {current ? (
                    <span className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full border border-white/15 text-[14px] font-bold text-white/60 [font-family:var(--font-heebo),sans-serif]">המסלול הנוכחי</span>
                  ) : owned || p.tier === "free" ? (
                    <span className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full border border-white/10 text-[13px] font-semibold text-white/40 [font-family:var(--font-heebo),sans-serif]">כלול אצלך</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setUnlockTier(p.tier)}
                      className={`inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full text-[14px] font-extrabold transition [font-family:var(--font-heebo),sans-serif] ${
                        p.highlight
                          ? "bg-gradient-to-b from-[#f0d9a8] to-[#d4af7a] text-[#1a140c] shadow-[0_12px_32px_-14px_rgba(212,175,122,0.9)] hover:brightness-105"
                          : "bg-white text-black hover:bg-white/85"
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

        <div className="mt-12 grid gap-6 lg:grid-cols-2">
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
    <section id="code" className="scroll-mt-32 rounded-[22px] border border-[#d4af7a]/25 bg-[#0b0c0a] p-6">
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
          className="min-h-[48px] flex-1 rounded-full border border-[#d4af7a]/25 bg-black/50 px-5 font-mono text-[15px] tracking-wider text-[#f0d9a8] outline-none placeholder:text-white/20 focus:border-[#d4af7a]/55"
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => void redeem()}
          className="inline-flex min-h-[48px] items-center justify-center rounded-full bg-gradient-to-b from-[#f0d9a8] to-[#d4af7a] px-6 text-[14px] font-extrabold text-[#1a140c] disabled:opacity-60 [font-family:var(--font-heebo),sans-serif]"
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
    <section className="rounded-[22px] border border-[#38e5ff]/20 bg-[#0b0c0a] p-6">
      <h2 className="flex items-center gap-2 text-[20px] font-extrabold text-white [font-family:var(--font-heebo),sans-serif]">
        <Plug className="size-5 text-[#38e5ff]" /> MCP אישי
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
            className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#38e5ff] px-5 text-[13px] font-extrabold text-black disabled:opacity-60 [font-family:var(--font-heebo),sans-serif]"
          >
            <Plug className="size-4" /> טוקן חדש
          </button>
          {fresh && (
            <div className="mt-4 rounded-xl border border-[#38e5ff]/30 bg-[#38e5ff]/[0.06] p-3">
              <p className="text-[12px] text-[#7af0ff]/85 [font-family:var(--font-heebo),sans-serif]">הטוקן מוצג פעם אחת. ההגדרה לדוגמה ל־Cursor (mcp.json):</p>
              <pre className="mt-2 max-h-48 overflow-auto rounded-lg bg-black/60 p-3 font-mono text-[11px] text-[#7af0ff]" dir="ltr">{snippet}</pre>
              <button
                type="button"
                onClick={async () => {
                  const ok = await copyPlainText(snippet);
                  say(ok ? "ההגדרה הועתקה" : "ההעתקה נחסמה", ok ? "ok" : "warn");
                }}
                className="mt-2 inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#38e5ff]/30 px-3 text-[12px] font-semibold text-[#7af0ff]"
              >
                <Copy className="size-3.5" /> העתקה
              </button>
            </div>
          )}
          <div className="mt-4 space-y-2">
            {rows.map((t) => (
              <div key={t.id} className="flex items-center gap-2 rounded-[14px] border border-white/[0.08] px-3 py-2.5">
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
