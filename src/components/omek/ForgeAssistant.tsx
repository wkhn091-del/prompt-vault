"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowUp,
  Check,
  ChevronDown,
  Copy,
  Download,
  KeyRound,
  Palette,
  Lock,
  RotateCcw,
  Sparkles,
  Square,
} from "lucide-react";
import { authFetch } from "@/lib/auth-fetch";
import { KeyWizard } from "./KeyWizard";
import { SkillDraftCard } from "./SkillDraftCard";
import { TenMeter } from "./TenMeter";
import { gradeCard, improvePrompt } from "@/lib/omek/standard";
import { ACTIVE_BRAND_KEY, BRAND_CHANGED } from "@/lib/omek/brand/kit";
import { copyPlainText } from "./protected-copy";

/** auto: a follow-up the app sent by itself (the Pro pass to 10), shown as a small note, not a bubble. */
type Msg = { role: "user" | "model"; text: string; auto?: boolean };

type Status = {
  signedIn: boolean;
  tier?: string;
  keyStorage?: boolean;
  ownKey?: { connected: boolean; addedAt: string | null; last4: string };
  taste?: { available: boolean; limit: number; used: number; remaining: number };
  level?: string;
};

const VARIANTS = {
  architect: {
    endpoint: "/api/os/assistant",
    store: "omek-architect-v1",
    name: "האדריכל",
    tagline: "כותבים מה רוצים, והוא בונה את הפורמט הכי חזק שיש",
    emptyTitle: "מה בונים היום?",
    emptySub: "האדריכל שואל רק מה שחשוב, ומחזיר פורמט מלא להדבקה ב־Cursor, Claude Code, Gemini או כלי הווידאו שלכם.",
    thinking: "האדריכל חושב…",
    placeholder: "תארו מה אתם רוצים לבנות…",
    footnote: "האדריכל יכול לטעות, כדאי לעבור על הפורמט",
  },
  skills: {
    endpoint: "/api/os/skills/build",
    store: "omek-skill-builder-v1",
    name: "בונה הסקילים",
    tagline: "רעיון במשפט אחד, וסקיל מקצועי ל-Claude Code ול-Cursor",
    emptyTitle: "איזה סקיל בונים?",
    emptySub: "כותבים מה רוצים לבנות. בונה הסקילים שואל רק מה שחשוב, ומחזיר סקיל מלא עם פרומפט פתיחה, מוכן ל-Claude Code או ל-Cursor.",
    thinking: "בונה הסקילים עובד…",
    placeholder: "למשל: משחק מכוניות למובייל, אתר למספרה יוקרתית, סרטון השקה למוצר…",
    footnote: "סקיל טוב נבדק לפני שבונים איתו. אפשר לבקש שינויים בכל שלב",
  },
} as const;

export type AssistantVariant = keyof typeof VARIANTS;

const SKILL_STARTERS = [
  "סקיל ל-Claude Code שבונה משחק מכוניות למובייל, ריאליסטי, בשלבים קטנים",
  "סקיל לאתר פרימיום למספרה בטבריה עם הזמנת תור בוואטסאפ",
  "סקיל לסרטון השקה של 30 שניות למוצר, בקוד, עם כתוביות בעברית",
  "סקיל לאפליקציית ניהול לידים לסטודיו, כהה ויוקרתית",
];

const STARTERS = [
  "פורמט לדף נחיתה פרימיום לקליניקה לאסתטיקה בטבריה, עם תור בוואטסאפ",
  "סקיל ל־Claude Code שבונה משחק מכוניות למובייל בשלבים קטנים",
  "פרומפט לרילס לפני/אחרי למספרה, 9:16 עם כתוביות בעברית",
  "פורמט ל־Cursor לאתר עסקי לעורך דין עם SEO מקומי מלא",
];

/** Splits a reply into text and :::format / :::skill / :::launch blocks (open blocks render as "building"). */
type Segment =
  | { kind: "text"; text: string }
  | { kind: "format" | "skill" | "launch"; title: string; name: string; body: string; done: boolean };

function attrs(raw: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of raw.matchAll(/(\w+)="([^"\n]*)"/g)) out[m[1]] = m[2];
  return out;
}

function parse(text: string): Segment[] {
  const out: Segment[] = [];
  const re = /^:::(format|skill|launch)((?:\s+\w+="[^"\n]*")*)\s*$/m;
  let rest = text;
  for (;;) {
    const m = re.exec(rest);
    if (!m) {
      if (rest.trim()) out.push({ kind: "text", text: rest });
      break;
    }
    const before = rest.slice(0, m.index);
    if (before.trim()) out.push({ kind: "text", text: before });
    const kind = m[1] as "format" | "skill" | "launch";
    const a = attrs(m[2] || "");
    const title = a.title || (kind === "skill" ? "הסקיל" : kind === "launch" ? "פרומפט פתיחה" : "הפורמט");
    const after = rest.slice(m.index + m[0].length);
    const end = /^:::\s*$/m.exec(after);
    if (!end) {
      out.push({ kind, title, name: a.name || "", body: after.replace(/^\n/, ""), done: false });
      break;
    }
    out.push({ kind, title, name: a.name || "", body: after.slice(0, end.index).replace(/^\n/, "").trimEnd(), done: true });
    rest = after.slice(end.index + end[0].length);
  }
  return out;
}

function inline(line: string): React.ReactNode[] {
  const parts = line.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((p, i) =>
    p.startsWith("**") && p.endsWith("**") ? (
      <strong key={i} className="font-bold text-white">
        {p.slice(2, -2)}
      </strong>
    ) : (
      <span key={i}>{p}</span>
    ),
  );
}

/** The AI architect inside /forge: converse, then get a world-class format. */
export function ForgeAssistant({
  projectType,
  tool,
  variant = "architect",
}: {
  projectType?: string | null;
  tool?: string | null;
  variant?: AssistantVariant;
}) {
  const V = VARIANTS[variant];
  const STORE = V.store;
  const starters = variant === "skills" ? SKILL_STARTERS : STARTERS;
  const [status, setStatus] = useState<Status | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ code: string; message: string } | null>(null);
  const [wizard, setWizard] = useState(false);
  const [level, setLevel] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const loadedRef = useRef(false);
  const jumpRef = useRef(false);

  const loadStatus = useCallback(async () => {
    try {
      const res = await authFetch("/api/os/assistant", { cache: "no-store" });
      setStatus((await res.json()) as Status);
    } catch {
      setStatus({ signedIn: false });
    }
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadStatus();
      if (loadedRef.current) return;
      loadedRef.current = true;
      try {
        const raw = sessionStorage.getItem(STORE);
        if (raw) setMessages((JSON.parse(raw) as Msg[]).slice(-24));
        // A brief handed over from the planner lands in the composer, ready to send.
        const draft = sessionStorage.getItem("omek-architect-draft");
        if (draft) {
          sessionStorage.removeItem("omek-architect-draft");
          setInput(draft.slice(0, 12000));
          window.setTimeout(() => taRef.current?.focus(), 200);
        }
      } catch {
        /* ignore */
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadStatus, STORE]);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORE, JSON.stringify(messages.slice(-24)));
    } catch {
      /* ignore */
    }
    const el = listRef.current;
    if (!el) return;
    // Wide screens: the list scrolls inside its frame. Phones: the page scrolls.
    const inner = getComputedStyle(el).overflowY === "auto" && el.scrollHeight > el.clientHeight + 1;
    if (inner) {
      el.scrollTo({ top: el.scrollHeight, behavior: busy ? "auto" : "smooth" });
    } else if (jumpRef.current) {
      jumpRef.current = false;
      const users = el.querySelectorAll<HTMLElement>("[data-msg='user']");
      (users[users.length - 1] ?? el).scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [messages, busy, STORE]);

  useEffect(() => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = `${Math.min(ta.scrollHeight, 200)}px`;
  }, [input]);

  const connected = Boolean(status?.ownKey?.connected);

  const firstUserText = messages.find((m) => m.role === "user")?.text ?? "";

  // The brand kit the AI writes with (the user's own, chosen here or on /brand).
  const [brands, setBrands] = useState<{ id: string; name: string }[]>([]);
  const [brandId, setBrandId] = useState<string | null>(null);
  useEffect(() => {
    if (!status?.signedIn) return;
    let live = true;
    const sync = async () => {
      const stored = window.localStorage.getItem(ACTIVE_BRAND_KEY);
      try {
        const r = await authFetch("/api/os/brand", { cache: "no-store" });
        const d = (await r.json().catch(() => ({}))) as { kits?: { id: string; name: string }[] };
        if (!live) return;
        const list = (d.kits ?? []).map((k) => ({ id: k.id, name: k.name }));
        setBrands(list);
        setBrandId(stored && list.some((k) => k.id === stored) ? stored : null);
      } catch {
        /* no brands: the chat works without one */
      }
    };
    void sync();
    window.addEventListener(BRAND_CHANGED, sync);
    return () => {
      live = false;
      window.removeEventListener(BRAND_CHANGED, sync);
    };
  }, [status?.signedIn]);
  function pickBrand(id: string | null) {
    if (id) window.localStorage.setItem(ACTIVE_BRAND_KEY, id);
    else window.localStorage.removeItem(ACTIVE_BRAND_KEY);
    setBrandId(id);
  }

  // Pro (and admin) get one automatic pass to 10 after each finished format or skill.
  const autoTen = status?.tier === "pro" || status?.tier === "admin";
  const autoRef = useRef<string | null>(null);
  const [autoTick, setAutoTick] = useState(0);
  useEffect(() => {
    if (!autoRef.current || busy) return;
    const prompt = autoRef.current;
    autoRef.current = null;
    void send(prompt, { auto: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoTick, busy]);

  async function send(text: string, opts: { auto?: boolean } = {}) {
    const clean = text.trim();
    if (!clean || busy) return;
    setError(null);
    const next: Msg[] = [...messages, { role: "user", text: clean, ...(opts.auto ? { auto: true } : {}) }];
    setMessages([...next, { role: "model", text: "" }]);
    setInput("");
    jumpRef.current = true;
    setBusy(true);
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      const res = await authFetch(V.endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ messages: next.map(({ role, text }) => ({ role, text })), projectType: projectType ?? null, tool: tool ?? null, brandId }),
        signal: ctrl.signal,
      });
      if (!res.ok || !res.body) {
        const body = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
        setMessages(next);
        setError({ code: body.error || "error", message: body.message || "משהו השתבש. נסו שוב." });
        if (body.error === "need_key" || body.error === "taste_over") void loadStatus();
        return;
      }
      const lvl = res.headers.get("x-omek-level");
      if (lvl) setLevel(decodeURIComponent(lvl));
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let acc = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += dec.decode(value, { stream: true });
        const snapshot = acc;
        setMessages([...next, { role: "model", text: snapshot }]);
      }
      if (!acc.trim()) {
        setMessages(next);
        setError({ code: "empty", message: "לא הגיעה תשובה. נסו שוב." });
      }
      // One automatic pass per user request, never a pass on a pass.
      if (autoTen && !opts.auto && acc.trim()) {
        const block = [...parse(acc)].reverse().find((seg) => (seg.kind === "format" || seg.kind === "skill") && seg.done);
        if (block && "body" in block) {
          const g = gradeCard(block.body, `${block.title ?? ""}\n${firstUserText || clean}`);
          if (g.score < 10) {
            autoRef.current = improvePrompt(g);
            setAutoTick((t) => t + 1);
          }
        }
      }
      if (res.headers.get("x-omek-source") === "taste") void loadStatus();
    } catch (e) {
      if ((e as Error)?.name === "AbortError") {
        setMessages((prev) => (prev.length && !prev[prev.length - 1].text ? prev.slice(0, -1) : prev));
      } else {
        setMessages(next);
        setError({ code: "network", message: "אין חיבור כרגע. נסו שוב." });
      }
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  }

  function stop() {
    autoRef.current = null;
    abortRef.current?.abort();
  }

  function reset() {
    stop();
    setMessages([]);
    setError(null);
  }

  const lastModel = messages.length && messages[messages.length - 1].role === "model" ? messages.length - 1 : -1;

  return (
    <section className="os-panel relative overflow-clip rounded-[28px]" dir="rtl" aria-label={V.name}>
      <div className="pointer-events-none absolute -top-24 right-10 h-56 w-80 rounded-full bg-[#ff7a45]/20 blur-[90px]" aria-hidden />
      <div className="pointer-events-none absolute -bottom-24 left-0 h-48 w-72 rounded-full bg-[#ffb35c]/10 blur-[90px]" aria-hidden />

      {/* Header */}
      <div className="relative flex flex-wrap items-center gap-3 border-b border-[#ff7a45]/12 px-4 py-4 sm:px-6">
        <span className="relative flex size-11 shrink-0 items-center justify-center">
          <span className="absolute inset-0 animate-[spin_9s_linear_infinite] rounded-2xl bg-[conic-gradient(from_0deg,#ff7a45,#ffb35c,#ffe0a8,#ff7a45)] opacity-90 blur-[1px]" aria-hidden />
          <span className="relative flex size-[40px] items-center justify-center rounded-[14px] bg-[#120d0a]">
            <Sparkles className="size-5 text-[#ffb08a]" />
          </span>
        </span>
        <div className="min-w-0 flex-1 [font-family:var(--font-heebo),sans-serif]">
          <h2 className="text-[18px] font-extrabold leading-tight text-white sm:text-[20px]">{V.name}</h2>
          <p className="truncate text-[12px] text-white/45">{V.tagline}</p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          {status?.signedIn && (
            <button
              type="button"
              onClick={() => setWizard(true)}
              className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-[12px] font-semibold transition [font-family:var(--font-heebo),sans-serif] ${
                connected
                  ? "border-[#ff7a45]/30 bg-[#ff7a45]/[0.08] text-[#ffb08a] hover:bg-[#ff7a45]/[0.14]"
                  : "border-[#ff7a45]/50 bg-gradient-to-r from-[#ff7a45]/20 to-[#ffb35c]/10 text-white hover:from-[#ff7a45]/30"
              }`}
            >
              <KeyRound className="size-3.5" />
              {connected ? (
                <>
                  מפתח אישי <span dir="ltr" className="font-mono">••{status?.ownKey?.last4}</span>
                </>
              ) : (
                "חיבור מפתח Gemini"
              )}
            </button>
          )}
          {status?.signedIn && (
            brands.length ? (
              <label className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/[0.12] bg-white/[0.03] ps-3 pe-1 text-[12px] text-white/60 [font-family:var(--font-heebo),sans-serif]">
                <Palette className="size-3.5 text-[#ffb08a]" />
                <select
                  value={brandId ?? ""}
                  onChange={(e) => pickBrand(e.target.value || null)}
                  className="h-8 max-w-[150px] rounded-full bg-transparent pe-2 text-[12px] font-semibold text-white/85 outline-none"
                  aria-label="ערכת המותג שה-AI כותב לפיה"
                >
                  <option value="" className="bg-[#120e0b]">בלי מותג</option>
                  {brands.map((b) => (
                    <option key={b.id} value={b.id} className="bg-[#120e0b]">{b.name}</option>
                  ))}
                </select>
              </label>
            ) : (
              <a href="/brand" className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/[0.1] px-3 text-[12px] text-white/50 transition hover:text-white [font-family:var(--font-heebo),sans-serif]">
                <Palette className="size-3.5" /> ערכת מותג
              </a>
            )
          )}
          {status?.signedIn && !connected && status.taste?.available && (
            <span className="inline-flex h-9 items-center rounded-full border border-white/[0.1] px-3 text-[12px] text-white/50 [font-family:var(--font-heebo),sans-serif]">
              טעימה: נותרו {status.taste.remaining} היום
            </span>
          )}
          {(level || status?.level) && status?.signedIn && (
            <span className="hidden h-9 items-center rounded-full border border-white/[0.08] px-3 text-[11px] text-white/40 sm:inline-flex [font-family:var(--font-heebo),sans-serif]">
              {level || status?.level}
            </span>
          )}
          {messages.length > 0 && (
            <button
              type="button"
              onClick={reset}
              className="inline-flex size-9 items-center justify-center rounded-full border border-white/[0.1] text-white/45 transition hover:border-[#ff7a45]/35 hover:text-white"
              aria-label="שיחה חדשה"
              title="שיחה חדשה"
            >
              <RotateCcw className="size-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Conversation */}
      <div ref={listRef} className="relative min-h-[260px] px-4 py-5 sm:px-6 lg:max-h-[min(680px,calc(100svh-300px))] lg:overflow-y-auto">
        {messages.length === 0 ? (
          <div className="os-fade flex flex-col items-center py-6 text-center sm:py-10">
            <p className="text-[12px] font-semibold text-[#ff9a6c] [font-family:var(--font-heebo),sans-serif]">מתחילים במשפט אחד</p>
            <h3 className="os-title mt-2 max-w-lg text-[26px] font-extrabold [font-family:var(--font-heebo),sans-serif] sm:text-[34px]">
              {V.emptyTitle}
            </h3>
            <p className="mt-2 max-w-md text-[14px] leading-relaxed text-white/45 [font-family:var(--font-heebo),sans-serif]">
              {V.emptySub}
            </p>
            <div className="mt-6 grid w-full max-w-2xl gap-2 sm:grid-cols-2">
              {starters.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => void send(s)}
                  disabled={busy || !status?.signedIn}
                  className="academy-card os-card rounded-2xl border border-white/[0.08] px-4 py-3 text-right text-[13px] leading-relaxed text-white/70 transition hover:text-white disabled:opacity-50 [font-family:var(--font-heebo),sans-serif]"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {messages.map((m, i) =>
              m.role === "user" && m.auto ? (
                <div key={i} data-msg="user" className="flex scroll-mt-28 justify-center">
                  <span className="os-fade inline-flex items-center gap-1.5 rounded-full border border-[#e8c87a]/30 bg-[#e8c87a]/[0.07] px-3 py-1 text-[12px] font-semibold text-[#ffe2a8] [font-family:var(--font-heebo),sans-serif]">
                    <Sparkles className="size-3.5" /> פרו: משלים אוטומטית לרמת 10
                  </span>
                </div>
              ) : m.role === "user" ? (
                <div key={i} data-msg="user" className="flex scroll-mt-28 justify-start">
                  <div className="max-w-[88%] whitespace-pre-wrap break-words rounded-2xl rounded-tr-md border border-[#ff7a45]/25 bg-gradient-to-b from-[#ff7a45]/[0.14] to-[#ff7a45]/[0.06] px-4 py-2.5 text-[14px] leading-relaxed text-white [font-family:var(--font-heebo),sans-serif] sm:max-w-[75%]">
                    {m.text}
                  </div>
                </div>
              ) : (
                <AssistantMessage
                  key={i}
                  thinking={V.thinking}
                  text={m.text}
                  streaming={busy && i === lastModel}
                  interactive={!busy && i === lastModel}
                  onPick={(t) => void send(t)}
                  hint={firstUserText}
                />
              ),
            )}
          </div>
        )}
      </div>

      {/* Error / gates */}
      {error && (
        <div className="relative mx-4 mb-3 flex flex-wrap items-center gap-3 rounded-2xl border border-[#ffb35c]/30 bg-[#ff7a45]/[0.07] px-4 py-3 sm:mx-6">
          <p className="min-w-0 flex-1 text-[13px] leading-relaxed text-white/80 [font-family:var(--font-heebo),sans-serif]">{error.message}</p>
          {(error.code === "need_key" || error.code === "taste_over" || error.code === "bad_key" || error.code === "own_quota") && (
            <button
              type="button"
              onClick={() => setWizard(true)}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] px-3.5 text-[12px] font-bold text-[#1a0e08] [font-family:var(--font-heebo),sans-serif]"
            >
              <KeyRound className="size-3.5" /> {connected ? "ניהול המפתח" : "חיבור מפתח"}
            </button>
          )}
        </div>
      )}

      {/* Composer */}
      <div
        className={`z-20 border-t border-[#ff7a45]/12 p-3 sm:p-4 lg:static lg:bg-black/30 lg:backdrop-blur-none ${
          messages.length > 0
            ? "sticky bottom-[calc(4.6rem+env(safe-area-inset-bottom))] bg-[#0d0a08]/95 backdrop-blur-xl lg:bottom-auto"
            : "relative bg-black/30"
        }`}
      >
        {status && !status.signedIn ? (
          <a
            href={variant === "skills" ? "/login?next=/skills" : "/login?next=/forge"}
            className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] text-[14px] font-extrabold text-[#1a0e08] [font-family:var(--font-heebo),sans-serif]"
          >
            <Lock className="size-4" /> מתחברים ומתחילים
          </a>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void send(input);
            }}
            className="flex items-end gap-2 rounded-2xl border border-[#ff7a45]/25 bg-black/55 p-1.5 shadow-[inset_0_1px_0_rgba(255,179,92,0.06)] transition focus-within:border-[#ff7a45]/55 focus-within:shadow-[0_0_0_3px_rgba(255,122,69,0.12)]"
          >
            <textarea
              ref={taRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  void send(input);
                }
              }}
              rows={1}
              maxLength={12000}
              placeholder={V.placeholder}
              className="max-h-[200px] min-h-[44px] flex-1 resize-none bg-transparent px-3 py-2.5 text-[16px] leading-relaxed text-white outline-none placeholder:text-white/30 [font-family:var(--font-heebo),sans-serif] sm:text-[15px]"
            />
            {busy ? (
              <button
                type="button"
                onClick={stop}
                className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-white/[0.14] bg-white/[0.06] text-white transition hover:bg-white/[0.1]"
                aria-label="עצירה"
              >
                <Square className="size-4 fill-current" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim()}
                className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#ff7a45] to-[#ffb35c] text-[#1a0e08] shadow-[0_10px_26px_-10px_rgba(255,122,69,0.95)] transition hover:brightness-110 disabled:opacity-35"
                aria-label="שליחה"
              >
                <ArrowUp className="size-5" />
              </button>
            )}
          </form>
        )}
        <p className="mt-2 text-center text-[11px] text-white/30 [font-family:var(--font-heebo),sans-serif]">
          Enter לשליחה · Shift+Enter לשורה חדשה · {V.footnote}
        </p>
      </div>

      {status?.signedIn && typeof document !== "undefined" && createPortal(
        <KeyWizard
          key={wizard ? "open" : "closed"}
          open={wizard}
          onClose={() => setWizard(false)}
          connected={connected}
          last4={status.ownKey?.last4 ?? ""}
          onChanged={() => {
            setError(null);
            void loadStatus();
          }}
        />,
        document.body,
      )}
    </section>
  );
}

function AssistantMessage({
  text,
  thinking,
  streaming,
  interactive,
  onPick,
  hint,
}: {
  thinking: string;
  text: string;
  streaming: boolean;
  interactive: boolean;
  onPick: (t: string) => void;
  hint?: string;
}) {
  const improve = interactive ? onPick : undefined;
  const segments = useMemo(() => parse(text), [text]);
  if (!text) {
    return (
      <div className="flex items-center gap-2 py-2" aria-live="polite">
        <span className="flex gap-1">
          {[0, 1, 2].map((d) => (
            <span key={d} className="size-2 animate-bounce rounded-full bg-[#ff9a6c]" style={{ animationDelay: `${d * 140}ms` }} />
          ))}
        </span>
        <span className="text-[13px] text-white/45 [font-family:var(--font-heebo),sans-serif]">{thinking}</span>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      {segments.map((s, i) => {
        if (s.kind === "text") return <RichText key={i} text={s.text} interactive={interactive} onPick={onPick} />;
        if (s.kind === "launch") {
          // A launch prompt that follows a skill rides inside the skill card.
          return segments[i - 1]?.kind === "skill" ? null : <FormatCard key={i} title={s.title} body={s.body} done={s.done} hint={hint} onImprove={improve} />;
        }
        if (s.kind === "skill") {
          const next = segments[i + 1];
          const launch = next && next.kind === "launch" ? next : null;
          return (
            <SkillDraftCard
              key={i}
              title={s.title}
              name={s.name}
              body={s.body}
              launch={launch?.body ?? ""}
              done={s.done && (!launch || launch.done) && !streaming}
              hint={hint}
              onImprove={improve}
            />
          );
        }
        return <FormatCard key={i} title={s.title} body={s.body} done={s.done && !streaming} hint={hint} onImprove={improve} />;
      })}
      {streaming && <span className="inline-block h-4 w-1.5 animate-pulse rounded-sm bg-[#ff9a6c]" aria-hidden />}
    </div>
  );
}

function RichText({ text, interactive, onPick }: { text: string; interactive: boolean; onPick: (t: string) => void }) {
  const lines = text.split("\n");
  const nodes: React.ReactNode[] = [];
  let options: string[] = [];
  let ideas: string[] = [];

  const flush = (key: string) => {
    if (options.length) {
      const opts = options;
      nodes.push(
        <div key={`o${key}`} className="flex flex-wrap gap-2">
          {opts.map((o) => (
            <button
              key={o}
              type="button"
              disabled={!interactive}
              onClick={() => onPick(o)}
              className="rounded-full border border-[#ff7a45]/30 bg-[#ff7a45]/[0.06] px-3.5 py-1.5 text-right text-[13px] text-[#ffd2b8] transition enabled:hover:border-[#ff7a45]/60 enabled:hover:bg-[#ff7a45]/[0.14] disabled:opacity-70 [font-family:var(--font-heebo),sans-serif]"
            >
              {o}
            </button>
          ))}
        </div>,
      );
      options = [];
    }
    if (ideas.length) {
      const list = ideas;
      nodes.push(
        <div key={`i${key}`} className="grid gap-1.5">
          {list.map((o) => (
            <button
              key={o}
              type="button"
              disabled={!interactive}
              onClick={() => onPick(o)}
              className="group flex items-center gap-2 rounded-xl border border-white/[0.07] bg-black/25 px-3 py-2 text-right text-[13px] text-white/70 transition enabled:hover:border-[#ff7a45]/40 enabled:hover:text-white disabled:opacity-70 [font-family:var(--font-heebo),sans-serif]"
            >
              <Sparkles className="size-3.5 shrink-0 text-[#ff9a6c]" />
              <span className="min-w-0 flex-1">{o}</span>
            </button>
          ))}
        </div>,
      );
      ideas = [];
    }
  };

  lines.forEach((raw, i) => {
    const line = raw.trimEnd();
    const opt = line.match(/^\s*[•·]\s+(.*)$/);
    const idea = line.match(/^\s*→\s*(.*)$/);
    if (opt) {
      options.push(opt[1].replace(/\*\*/g, ""));
      return;
    }
    if (idea) {
      ideas.push(idea[1].replace(/\*\*/g, ""));
      return;
    }
    flush(String(i));
    if (!line.trim()) return;
    const h = line.match(/^#{1,4}\s+(.*)$/);
    if (h) {
      nodes.push(
        <p key={i} className="pt-1 text-[15px] font-extrabold text-white [font-family:var(--font-heebo),sans-serif]">
          {inline(h[1])}
        </p>,
      );
      return;
    }
    const li = line.match(/^\s*(?:[-*]|\d+[.)])\s+(.*)$/);
    nodes.push(
      <p
        key={i}
        className={`text-[14px] leading-[1.8] text-white/75 [font-family:var(--font-heebo),sans-serif] ${li ? "pr-4 relative before:absolute before:right-0 before:top-[0.8em] before:size-1.5 before:rounded-full before:bg-[#ff7a45]/70" : ""}`}
      >
        {inline(li ? li[1] : line)}
      </p>,
    );
  });
  flush("end");
  return <div className="space-y-2">{nodes}</div>;
}

function FormatCard({
  title,
  body,
  done,
  hint,
  onImprove,
}: {
  title: string;
  body: string;
  done: boolean;
  hint?: string;
  onImprove?: (prompt: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const lines = body.split("\n").length;
  const preview = body.split("\n").slice(0, 7).join("\n");

  async function copy() {
    const ok = await copyPlainText(body);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    }
  }

  function download() {
    const blob = new Blob([body], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title.replace(/[\\/:*?"<>|]+/g, "").slice(0, 60) || "format"}.md`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className={`os-fade relative overflow-hidden rounded-[22px] border border-[#ff7a45]/35 bg-gradient-to-b from-[#1a130e] to-[#0c0a09] shadow-[0_24px_60px_-30px_rgba(255,122,69,0.75),inset_0_1px_0_rgba(255,179,92,0.12)] ${done ? "os-done-pop" : "os-building"}`}>
      <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-[radial-gradient(ellipse_60%_100%_at_85%_0%,rgba(255,122,69,0.22),transparent_70%)]" aria-hidden />
      <div className="relative flex items-center gap-3 border-b border-[#ff7a45]/15 px-4 py-3">
        <span className="os-num size-8 shrink-0 rounded-xl">
          {done ? <Check className="size-4" /> : <Sparkles className="size-4 animate-pulse" />}
        </span>
        <div className="min-w-0 flex-1 [font-family:var(--font-heebo),sans-serif]">
          <p className="text-[11px] font-semibold text-[#ff9a6c]">{done ? "פורמט מוכן" : "בונה את הפורמט…"}</p>
          <p className="truncate text-[15px] font-extrabold text-white">{title}</p>
        </div>
        <span className="shrink-0 text-[11px] text-white/35 [font-family:var(--font-heebo),sans-serif]">{lines} שורות</span>
      </div>

      <div className="relative">
        <pre
          dir="rtl"
          className={`whitespace-pre-wrap break-words px-4 py-4 text-[13px] leading-[1.8] text-white/75 [font-family:var(--font-heebo),ui-sans-serif,sans-serif] ${
            open ? "max-h-[52svh] overflow-auto" : "max-h-[11.5rem] overflow-hidden"
          }`}
        >
          {open ? body : preview}
        </pre>
        {!open && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#0c0a09] to-transparent" aria-hidden />
        )}
      </div>

      {done && <TenMeter text={body} hint={`${title}\n${hint ?? ""}`} onImprove={onImprove} />}

      <div className="relative flex flex-wrap gap-2 border-t border-[#ff7a45]/12 bg-black/25 p-2.5">
        <button
          type="button"
          disabled={!done}
          onClick={() => void copy()}
          className="inline-flex min-h-[44px] min-w-0 flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] px-3 text-[14px] font-extrabold text-[#1a0e08] shadow-[0_10px_26px_-12px_rgba(255,122,69,0.95)] transition hover:brightness-110 disabled:opacity-45 [font-family:var(--font-heebo),sans-serif]"
        >
          {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
          {copied ? "הועתק" : "העתקה חכמה"}
        </button>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/[0.12] bg-white/[0.03] px-3.5 text-[13px] font-semibold text-white/70 transition hover:border-[#ff7a45]/35 hover:text-white [font-family:var(--font-heebo),sans-serif]"
        >
          <ChevronDown className={`size-4 transition ${open ? "rotate-180" : ""}`} />
          {open ? "צמצום" : "הכול"}
        </button>
        <button
          type="button"
          disabled={!done}
          onClick={download}
          className="inline-flex size-11 items-center justify-center rounded-xl border border-white/[0.12] bg-white/[0.03] text-white/60 transition hover:border-[#ff7a45]/35 hover:text-white disabled:opacity-40"
          aria-label="הורדה כקובץ"
          title="הורדה כקובץ .md"
        >
          <Download className="size-4" />
        </button>
      </div>
    </div>
  );
}
