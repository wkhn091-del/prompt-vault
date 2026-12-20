"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { VAULT_URL } from "../../lib/vault-url";

type Tier = "free" | "course" | "pro" | "admin";

const RANK: Record<Tier, number> = { free: 0, course: 1, pro: 2, admin: 3 };
const LABEL: Record<Tier, string> = { free: "טעימה", course: "קורס", pro: "Pro", admin: "Admin" };

const MODULES = [
  { n: "01", title: "ספריית־העל", body: "מאות פורמטים, 79 סקריפטי השיטה, סקילים רשמיים ו־113 סקילי משחקים, עם השיעורים שמחוברים אליהם." },
  { n: "02", title: "המפעל", body: "משפט אחד → פרומפט־על, קובץ חוקים, מפת שלבים ושער איכות. לאתרים, תלת־ממד, משחקים, סוכנים ורילס." },
  { n: "03", title: "הסטודיו", body: "מליד לדמו שמוכן למכירה: בדיקת \"מוכן למכור\", תסריט שיחה, כרטיסי התנגדויות ורילס לפני/אחרי." },
  { n: "04", title: "MCP אישי", body: "מושכים את הכול ישר ל־Cursor ו־Claude Code, בלי להעתיק ולהדביק." },
];

const PLANS: { tier: "free" | "course" | "pro"; title: string; line: string; perks: string[] }[] = [
  { tier: "free", title: "טעימה", line: "פתוח לכל מי שמחובר", perks: ["חיפוש בספרייה", "יסודות ופורמט בסיסי", "שאלון אפיון", "טעימה מהמפעל"] },
  { tier: "course", title: "קורס", line: "לבנות ולמכור את האתר הראשון", perks: ["מפת הקורס, השיעורים והפורמטים", "79 סקריפטי השיטה", "המפעל לדפי נחיתה ואתרים", "שער מוכן למכור, מבחן ותעודה"] },
  { tier: "pro", title: "Pro", line: "המערכת המלאה של הסטודיו", perks: ["המפעל המלא: משחקים, תלת־ממד, וידאו", "כל ספריית הסקילים והפורמטים", "סטודיו הדמואים וערכת הסגירה", "MCP אישי"] },
];

/** SiteForge product page for Omek OS — tiers, current plan and the way in. */
export function OmekOsProduct() {
  const params = useSearchParams();
  const focus = params.get("plan");
  const [tier, setTier] = useState<Tier | null>(null);
  const [soon, setSoon] = useState<"course" | "pro" | null>(null);

  useEffect(() => {
    let alive = true;
    void fetch("/api/tier", { credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((b: { tier?: Tier } | null) => {
        if (alive) setTier(b?.tier ?? "free");
      })
      .catch(() => alive && setTier("free"));
    return () => {
      alive = false;
    };
  }, []);

  return (
    <main className="relative z-10 mx-auto max-w-[1200px] px-4 pb-24 pt-10 sm:px-6 lg:px-8" dir="rtl">
      <p className="font-mono text-[11px] uppercase tracking-[0.28em] text-[#ff7a45]/70 [direction:ltr] [text-align:right]">Studio Omek · OS</p>
      <h1 className="lib-hero-title mt-3 text-white">
        <span className="bg-gradient-to-l from-[#ff7a45] via-[#ffb35c] to-[#ffe0a8] bg-clip-text text-transparent">Omek OS</span>
      </h1>
      <p className="mt-4 max-w-2xl text-[16px] leading-relaxed text-white/60 [font-family:var(--font-heebo),sans-serif]">
        המערכת שהסטודיו בונה איתה אתרים, משחקים וסוכנים, עכשיו פתוחה לתלמידים: הספרייה, המפעל, הסטודיו וחיבור MCP אישי, באותו חשבון של Prompt Vault.
      </p>
      {tier && (
        <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-[#ff7a45]/30 bg-[#ff7a45]/10 px-4 py-2 text-[13px] font-semibold text-[#ffb08a] [font-family:var(--font-heebo),sans-serif]">
          המסלול שלך: {LABEL[tier]}
        </p>
      )}

      <section className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {MODULES.map((m) => (
          <article key={m.n} className="academy-card rounded-[22px] border border-white/[0.08] bg-[#0c0a09]/80 p-5">
            <span className="font-mono text-[12px] text-[#ff7a45]/60">{m.n}</span>
            <h2 className="mt-2 text-[18px] font-extrabold text-white [font-family:var(--font-heebo),sans-serif]">{m.title}</h2>
            <p className="mt-2 text-[13px] leading-relaxed text-white/55 [font-family:var(--font-heebo),sans-serif]">{m.body}</p>
          </article>
        ))}
      </section>

      <section className="mt-14 grid gap-4 md:grid-cols-3">
        {PLANS.map((p) => {
          const owned = tier !== null && RANK[tier] >= RANK[p.tier];
          const focused = focus === p.tier;
          const gold = p.tier === "pro";
          return (
            <article
              key={p.tier}
              className={`relative flex flex-col overflow-hidden rounded-[26px] border p-6 ${
                gold
                  ? "border-[#d4af7a]/45 bg-[linear-gradient(160deg,#1a130b,#0a0807_65%)]"
                  : "border-white/[0.09] bg-[#0c0a09]/85"
              } ${focused ? "ring-2 ring-[#ffb35c]/60" : ""}`}
            >
              <h3 className={`text-[28px] font-extrabold [font-family:var(--font-heebo),sans-serif] ${gold ? "text-[#f0d9a8]" : "text-white"}`}>{p.title}</h3>
              <p className="text-[14px] text-white/50 [font-family:var(--font-heebo),sans-serif]">{p.line}</p>
              <ul className="mt-5 space-y-2">
                {p.perks.map((x) => (
                  <li key={x} className="flex items-start gap-2 text-[14px] text-white/70 [font-family:var(--font-heebo),sans-serif]">
                    <span className={`mt-2 size-1.5 shrink-0 rounded-full ${gold ? "bg-[#d4af7a]" : "bg-[#ff7a45]"}`} />
                    {x}
                  </li>
                ))}
              </ul>
              <div className="mt-auto space-y-2 pt-6">
                {owned ? (
                  <a href={`${VAULT_URL}/library`} className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full border border-white/15 text-[14px] font-bold text-white/75 [font-family:var(--font-heebo),sans-serif]">
                    פתוח אצלך · לספרייה
                  </a>
                ) : (
                  <>
                    {p.tier !== "free" && (
                      <button
                        type="button"
                        onClick={() => setSoon(p.tier as "course" | "pro")}
                        className={`inline-flex min-h-[46px] w-full items-center justify-center rounded-full text-[14px] font-extrabold [font-family:var(--font-heebo),sans-serif] ${
                          gold ? "bg-gradient-to-b from-[#f0d9a8] to-[#d4af7a] text-[#1a140c]" : "bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] text-[#1a0e08]"
                        }`}
                      >
                        הצטרפות למסלול {p.title}
                      </button>
                    )}
                    <a href={`${VAULT_URL}/upgrade#code`} className="inline-flex min-h-[42px] w-full items-center justify-center rounded-full border border-[#ff7a45]/30 text-[13px] font-semibold text-[#ffb08a] [font-family:var(--font-heebo),sans-serif]">
                      יש לי קוד גישה
                    </a>
                  </>
                )}
              </div>
            </article>
          );
        })}
      </section>

      {soon && (
        <div
          className="fixed inset-0 z-[100] flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setSoon(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md overflow-hidden rounded-t-[26px] border border-[#d4af7a]/30 bg-[linear-gradient(160deg,#17110a,#0a0807_65%)] p-6 sm:rounded-[26px]"
          >
            <button
              type="button"
              onClick={() => setSoon(null)}
              className="absolute left-4 top-4 flex size-9 items-center justify-center rounded-full border border-white/[0.12] text-white/55 hover:text-white"
              aria-label="סגירה"
            >
              ×
            </button>
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#d4af7a]/70 [direction:ltr] [text-align:right]">
              {LABEL[soon]} · coming soon
            </p>
            <h2 className="mt-1 text-[24px] font-extrabold text-[#f0d9a8] [font-family:var(--font-heebo),sans-serif]">ההרשמה נפתחת בקרוב</h2>
            <p className="mt-2 text-[14px] leading-relaxed text-white/60 [font-family:var(--font-heebo),sans-serif]">
              מסלול {LABEL[soon]} עוד לא פתוח להרשמה. כבר קיבלת קוד גישה מהסטודיו? פותחים איתו את המסלול ב־Prompt Vault.
            </p>
            <a
              href={`${VAULT_URL}/upgrade#code`}
              className="mt-5 inline-flex min-h-[48px] w-full items-center justify-center rounded-full bg-gradient-to-b from-[#f0d9a8] to-[#d4af7a] text-[14px] font-extrabold text-[#1a140c] [font-family:var(--font-heebo),sans-serif]"
            >
              פתיחה עם קוד גישה
            </a>
          </div>
        </div>
      )}
    </main>
  );
}
