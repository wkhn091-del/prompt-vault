"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowUp,
  Check,
  ChevronDown,
  Cloud,
  CloudOff,
  Copy,
  Download,
  KeyRound,
  Palette,
  Lock,
  MessageSquare,
  PanelRight,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { authFetch } from "@/lib/auth-fetch";
import { AUTO_MODEL, OR_PREFIX, parseModelId, type ModelsResponse, type ProviderId, type SubscriptionTarget } from "@/lib/omek/ai/model-options";
import { splitThoughts } from "@/lib/omek/ai/stream-protocol";
import { ModelPicker } from "./ModelPicker";
import { KeyWizard } from "./KeyWizard";
import { ProviderHub, type HubTab } from "./ProviderHub";
import { HandoffCard } from "./HandoffCard";
import { SkillDraftCard } from "./SkillDraftCard";
import { TenMeter } from "./TenMeter";
import { gradeCard, improvePrompt } from "@/lib/omek/standard";
import { ACTIVE_BRAND_KEY, BRAND_CHANGED } from "@/lib/omek/brand/kit";
import { copyPlainText } from "./protected-copy";

/**
 * auto: a follow-up the app sent by itself (the Pro pass to 10), shown as a small note, not a bubble.
 * `thoughts` / `thinkMs` live only in this tab; they are never sent or saved.
 * `handoff`: a subscription-mode turn waiting for the user to paste the answer (text stays empty until then).
 */
type Msg = {
  role: "user" | "model";
  text: string;
  auto?: boolean;
  thoughts?: string;
  thinkMs?: number;
  handoff?: { package: string; target: SubscriptionTarget };
};

/** Which provider tab an error should open in the provider hub. */
function hubTabFor(code: string, provider: ProviderId | undefined, model: string): HubTab | null {
  if (provider) return provider;
  if (code === "need_openrouter_key" || code === "bad_openrouter_key" || code === "or_credits") return "openrouter";
  if (code === "need_key" || code === "taste_over" || code === "bad_key" || code === "own_quota") {
    return model.startsWith(OR_PREFIX) ? "openrouter" : "gemini";
  }
  return null;
}

type Status = {
  signedIn: boolean;
  tier?: string;
  keyStorage?: boolean;
  ownKey?: { connected: boolean; addedAt: string | null; last4: string };
  taste?: { available: boolean; limit: number; used: number; remaining: number };
  level?: string;
};

type ConvMeta = { id: string; title: string; messageCount: number; updatedAt: string };
type LocalConv = ConvMeta & { messages: Msg[]; synced: boolean };
type LocalCache = { activeId: string | null; convs: LocalConv[] };

const VARIANTS = {
  architect: {
    endpoint: "/api/os/assistant",
    legacyStore: "omek-architect-v1",
    cache: "omek-chats-v2:architect",
    name: "האדריכל",
    tagline: "כותבים מה רוצים, והוא בונה את הפורמט הכי חזק שיש",
    emptyTitle: "מה בונים היום?",
    emptySub: "האדריכל שואל רק מה שחשוב, ומחזיר פורמט מלא להדבקה ב־Cursor, Claude Code, Gemini או כלי הווידאו שלכם.",
    thinking: "האדריכל חושב",
    stages: [
      "קורא את הבקשה",
      "מזהה מה באמת צריך לבנות",
      "בוחר את מבנה הפורמט",
      "מנסח חוקים ושלבים",
      "כותב את הפורמט המלא",
      "מלטש לפני שליחה",
    ],
    placeholder: "תארו מה אתם רוצים לבנות…",
    footnote: "האדריכל יכול לטעות, כדאי לעבור על הפורמט",
    loginNext: "/forge",
  },
  skills: {
    endpoint: "/api/os/skills/build",
    legacyStore: "omek-skill-builder-v1",
    cache: "omek-chats-v2:skills",
    name: "בונה הסקילים",
    tagline: "רעיון במשפט אחד, וסקיל מקצועי ל-Claude Code ול-Cursor",
    emptyTitle: "איזה סקיל בונים?",
    emptySub: "כותבים מה רוצים לבנות. בונה הסקילים שואל רק מה שחשוב, ומחזיר סקיל מלא עם פרומפט פתיחה, מוכן ל-Claude Code או ל-Cursor.",
    thinking: "בונה הסקילים חושב",
    stages: [
      "קורא את הרעיון",
      "מגדיר מתי הסקיל נדלק",
      "בונה את שלבי העבודה",
      "כותב חוקים ובדיקות",
      "מכין פרומפט פתיחה",
      "מלטש לפני שליחה",
    ],
    placeholder: "למשל: משחק מכוניות למובייל, אתר למספרה יוקרתית, סרטון השקה למוצר…",
    footnote: "סקיל טוב נבדק לפני שבונים איתו. אפשר לבקש שינויים בכל שלב",
    loginNext: "/skills",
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

const LOCAL_LIMIT = 40;
const DRAFT_KEY = "omek-architect-draft";

function newId(): string {
  const c = globalThis.crypto as Crypto & { randomUUID?: () => string };
  if (typeof c.randomUUID === "function") return c.randomUUID();
  const b = new Uint8Array(16);
  c.getRandomValues(b);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

function titleFrom(messages: Msg[]): string {
  const first = messages.find((m) => m.role === "user")?.text ?? "";
  const line = first.replace(/\s+/g, " ").trim();
  if (!line) return "שיחה חדשה";
  return line.length > 60 ? `${line.slice(0, 57).trimEnd()}…` : line;
}

function readCache(key: string): LocalCache {
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const c = JSON.parse(raw) as LocalCache;
      if (Array.isArray(c.convs)) return { activeId: c.activeId ?? null, convs: c.convs };
    }
  } catch {
    /* ignore */
  }
  return { activeId: null, convs: [] };
}

function writeCache(key: string, cache: LocalCache) {
  const convs = [...cache.convs].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, LOCAL_LIMIT);
  for (let n = convs.length; n > 0; n--) {
    try {
      localStorage.setItem(key, JSON.stringify({ activeId: cache.activeId, convs: convs.slice(0, n) }));
      return;
    } catch {
      /* quota: keep fewer conversations */
    }
  }
}

const rtf = typeof Intl !== "undefined" ? new Intl.RelativeTimeFormat("he", { numeric: "auto" }) : null;
function ago(iso: string): string {
  const s = (new Date(iso).getTime() - Date.now()) / 1000;
  if (!rtf || !Number.isFinite(s)) return "";
  const abs = Math.abs(s);
  if (abs < 60) return "עכשיו";
  if (abs < 3600) return rtf.format(Math.round(s / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(s / 3600), "hour");
  if (abs < 86400 * 30) return rtf.format(Math.round(s / 86400), "day");
  return new Date(iso).toLocaleDateString("he-IL");
}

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
  const parts = line.split(/(\*\*[^*]+\*\*|`[^`\n]+`)/g);
  return parts.map((p, i) => {
    if (p.startsWith("**") && p.endsWith("**") && p.length > 4) {
      return (
        <strong key={i} className="font-bold text-white">
          {p.slice(2, -2)}
        </strong>
      );
    }
    if (p.startsWith("`") && p.endsWith("`") && p.length > 2) {
      return (
        <code key={i} dir="ltr" className="rounded-md border border-white/[0.08] bg-white/[0.06] px-1.5 py-0.5 font-mono text-[12.5px] text-[#ffd2b8]">
          {p.slice(1, -1)}
        </code>
      );
    }
    return <span key={i}>{p}</span>;
  });
}

/** The AI chat inside /forge and /skills: saved conversations, real chat controls. */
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
  const starters = variant === "skills" ? SKILL_STARTERS : STARTERS;
  const [status, setStatus] = useState<Status | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [convs, setConvs] = useState<ConvMeta[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [cloud, setCloud] = useState<boolean | null>(null);
  const [drawer, setDrawer] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [loadingConv, setLoadingConv] = useState(false);
  const [error, setError] = useState<{ code: string; message: string; provider?: ProviderId } | null>(null);
  const [wizard, setWizard] = useState(false);
  const [hub, setHub] = useState<HubTab | null>(null);
  const [level, setLevel] = useState<string | null>(null);
  const [thinkStart, setThinkStart] = useState(0);
  const [models, setModels] = useState<ModelsResponse | null>(null);
  const [model, setModel] = useState<string>(AUTO_MODEL);
  const modelKey = `omek-model:${variant}`;

  const loadModels = useCallback(async () => {
    try {
      const res = await authFetch("/api/os/models", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as ModelsResponse;
      setModels(data);
      setModel((cur) => (data.options.some((o) => o.id === cur && o.available) ? cur : AUTO_MODEL));
    } catch {
      /* the picker stays on auto */
    }
  }, []);

  const chooseModel = useCallback(
    (id: string) => {
      setModel(id);
      try {
        localStorage.setItem(modelKey, id);
      } catch {
        /* ignore */
      }
    },
    [modelKey],
  );
  const abortRef = useRef<AbortController | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const loadedRef = useRef(false);
  const jumpRef = useRef(false);
  const cacheRef = useRef<LocalCache>({ activeId: null, convs: [] });
  const activeRef = useRef<string | null>(null);
  const cloudRef = useRef(false);
  const saveChain = useRef<Promise<unknown>>(Promise.resolve());

  const loadStatus = useCallback(async () => {
    try {
      const res = await authFetch("/api/os/assistant", { cache: "no-store" });
      setStatus((await res.json()) as Status);
    } catch {
      setStatus({ signedIn: false });
    }
  }, []);

  const commitCache = useCallback(() => {
    cacheRef.current.activeId = activeRef.current;
    writeCache(V.cache, cacheRef.current);
  }, [V.cache]);

  const pushToCloud = useCallback(
    (conv: LocalConv) => {
      if (!cloudRef.current) return;
      const body = JSON.stringify({ id: conv.id, variant, title: conv.title, messages: conv.messages, projectType: projectType ?? null });
      saveChain.current = saveChain.current
        .then(async () => {
          const res = await authFetch("/api/os/conversations", { method: "POST", body });
          const local = cacheRef.current.convs.find((c) => c.id === conv.id);
          if (local) local.synced = res.ok;
          if (!res.ok && res.status === 503) {
            cloudRef.current = false;
            setCloud(false);
          }
          commitCache();
        })
        .catch(() => {
          /* stays unsynced locally, retried on next load */
        });
    },
    [variant, projectType, commitCache],
  );

  /** Saves the active conversation locally at once, then to the cloud. */
  const persist = useCallback(
    (id: string, all: Msg[]) => {
      const msgs: Msg[] = all.filter((m) => m.text.trim()).map(({ role, text }) => ({ role, text }));
      if (!msgs.length) return;
      const now = new Date().toISOString();
      const existing = cacheRef.current.convs.find((c) => c.id === id);
      const conv: LocalConv = {
        id,
        title: existing?.title && existing.title !== "שיחה חדשה" ? existing.title : titleFrom(msgs),
        messageCount: msgs.length,
        updatedAt: now,
        messages: msgs,
        synced: false,
      };
      cacheRef.current.convs = [conv, ...cacheRef.current.convs.filter((c) => c.id !== id)];
      commitCache();
      setConvs((prev) => [
        { id, title: conv.title, messageCount: conv.messageCount, updatedAt: now },
        ...prev.filter((c) => c.id !== id),
      ]);
      pushToCloud(conv);
    },
    [commitCache, pushToCloud],
  );

  const openConv = useCallback(
    async (id: string) => {
      abortRef.current?.abort();
      setError(null);
      setEditing(null);
      setDrawer(false);
      activeRef.current = id;
      setActiveId(id);
      const local = cacheRef.current.convs.find((c) => c.id === id);
      setMessages(local?.messages ?? []);
      commitCache();
      if (!cloudRef.current) return;
      if (!local) setLoadingConv(true);
      try {
        const res = await authFetch(`/api/os/conversations/${id}`, { cache: "no-store" });
        if (!res.ok) return;
        const { conversation } = (await res.json()) as { conversation: ConvMeta & { messages: Msg[] } };
        // Unsynced local edits win; they are pushed on their own.
        const useServer = !local || (local.synced && conversation.updatedAt >= local.updatedAt);
        if (activeRef.current === id && useServer) {
          setMessages(conversation.messages);
          cacheRef.current.convs = [
            { ...conversation, synced: true },
            ...cacheRef.current.convs.filter((c) => c.id !== id),
          ];
          commitCache();
        }
      } catch {
        /* keep the local copy */
      } finally {
        setLoadingConv(false);
      }
    },
    [commitCache],
  );

  const newChat = useCallback(() => {
    abortRef.current?.abort();
    activeRef.current = null;
    setActiveId(null);
    setMessages([]);
    setError(null);
    setEditing(null);
    setDrawer(false);
    commitCache();
    window.setTimeout(() => taRef.current?.focus(), 50);
  }, [commitCache]);

  useEffect(() => {
    if (loadedRef.current) return;
    const id = window.setTimeout(async () => {
      if (loadedRef.current) return;
      loadedRef.current = true;
      void loadStatus();
      try {
        const saved = localStorage.getItem(modelKey);
        if (saved) setModel(saved);
      } catch {
        /* ignore */
      }
      void loadModels();
      const cache = readCache(V.cache);
      // One-time move of the old single-tab chat into the saved list.
      try {
        const legacy = sessionStorage.getItem(V.legacyStore);
        if (legacy) {
          sessionStorage.removeItem(V.legacyStore);
          const msgs = (JSON.parse(legacy) as Msg[]).filter((m) => m?.text);
          if (msgs.length) {
            const conv: LocalConv = {
              id: newId(),
              title: titleFrom(msgs),
              messageCount: msgs.length,
              updatedAt: new Date().toISOString(),
              messages: msgs,
              synced: false,
            };
            cache.convs.unshift(conv);
            cache.activeId = conv.id;
          }
        }
      } catch {
        /* ignore */
      }
      cacheRef.current = cache;
      setConvs(cache.convs.map(({ id: cid, title, messageCount, updatedAt }) => ({ id: cid, title, messageCount, updatedAt })));
      const active = cache.convs.find((c) => c.id === cache.activeId);
      if (active) {
        activeRef.current = active.id;
        setActiveId(active.id);
        setMessages(active.messages);
      }
      try {
        const draft = sessionStorage.getItem(DRAFT_KEY);
        if (draft && variant === "architect") {
          sessionStorage.removeItem(DRAFT_KEY);
          activeRef.current = null;
          setActiveId(null);
          setMessages([]);
          setInput(draft.slice(0, 12000));
          window.setTimeout(() => taRef.current?.focus(), 200);
        }
      } catch {
        /* ignore */
      }

      try {
        const res = await authFetch(`/api/os/conversations?variant=${variant}`, { cache: "no-store" });
        if (!res.ok) {
          setCloud(res.status === 401 ? null : false);
          return;
        }
        const { items } = (await res.json()) as { items: ConvMeta[] };
        cloudRef.current = true;
        setCloud(true);
        const server = new Map(items.map((c) => [c.id, c]));
        const unsynced = cacheRef.current.convs.filter((c) => !c.synced || !server.has(c.id));
        const merged = [...items];
        for (const c of unsynced) {
          if (!server.has(c.id)) merged.push({ id: c.id, title: c.title, messageCount: c.messageCount, updatedAt: c.updatedAt });
          pushToCloud(c);
        }
        merged.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
        setConvs(merged);
        const act = activeRef.current;
        if (act && server.has(act)) {
          const local = cacheRef.current.convs.find((c) => c.id === act);
          if (!local || (local.synced && server.get(act)!.updatedAt > local.updatedAt)) void openConv(act);
        }
      } catch {
        setCloud(false);
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadStatus, loadModels, modelKey, V.cache, V.legacyStore, variant, pushToCloud, openConv]);

  useEffect(() => {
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
  }, [messages, busy]);

  useEffect(() => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = `${Math.min(ta.scrollHeight, 220)}px`;
  }, [input]);

  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawer]);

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

  /** Sends `text` after `opts.base` (defaults to the whole conversation). */
  async function send(text: string, opts: { auto?: boolean; base?: Msg[] } = {}) {
    const clean = text.trim();
    if (!clean || busy) return;
    setError(null);
    setEditing(null);
    // A handoff the user never answered is dropped, so the history stays user/model alternating.
    const history = (opts.base ?? messages).filter((m) => m.text.trim());
    const next: Msg[] = [...history, { role: "user", text: clean, ...(opts.auto ? { auto: true } : {}) }];
    const id = activeRef.current ?? newId();
    if (!activeRef.current) {
      activeRef.current = id;
      setActiveId(id);
    }
    const startedAt = Date.now();
    setThinkStart(startedAt);
    setMessages([...next, { role: "model", text: "" }]);
    setInput("");
    jumpRef.current = true;
    setBusy(true);
    persist(id, next);
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    let acc = "";
    let answer = "";
    let thoughts = "";
    let thinkMs: number | undefined;
    const reply = (): Msg => ({ role: "model", text: answer, thoughts: thoughts || undefined, thinkMs });
    try {
      const res = await authFetch(V.endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          messages: next.map(({ role, text: t }) => ({ role, text: t })),
          projectType: projectType ?? null,
          tool: tool ?? null,
          brandId,
          model,
        }),
        signal: ctrl.signal,
      });
      if (!res.ok || !res.body) {
        const body = (await res.json().catch(() => ({}))) as { error?: string; message?: string; provider?: ProviderId };
        if (activeRef.current === id) setMessages(next);
        setError({ code: body.error || "error", message: body.message || "משהו השתבש. נסו שוב.", provider: body.provider });
        if (body.error === "need_key" || body.error === "taste_over") void loadStatus();
        return;
      }
      if (res.headers.get("content-type")?.includes("application/json")) {
        // Subscription mode: the server packed the turn for the user's own Claude / ChatGPT / Gemini.
        const body = (await res.json().catch(() => ({}))) as { package?: string; target?: SubscriptionTarget };
        if (!body.package || !body.target) {
          if (activeRef.current === id) setMessages(next);
          setError({ code: "error", message: "משהו השתבש. נסו שוב." });
          return;
        }
        if (activeRef.current === id) setMessages([...next, { role: "model", text: "", handoff: { package: body.package, target: body.target } }]);
        return;
      }
      const lvl = res.headers.get("x-omek-level");
      if (lvl) setLevel(decodeURIComponent(lvl));
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += dec.decode(value, { stream: true });
        const split = splitThoughts(acc);
        answer = split.answer;
        thoughts = split.thoughts;
        if (thinkMs === undefined && answer.trim()) thinkMs = Date.now() - startedAt;
        if (activeRef.current === id) setMessages([...next, reply()]);
      }
      if (!answer.trim()) {
        if (activeRef.current === id) setMessages(next);
        setError({ code: "empty", message: "לא הגיעה תשובה. נסו שוב." });
      }
      // One automatic pass per user request, never a pass on a pass.
      if (autoTen && !opts.auto && answer.trim()) {
        const block = [...parse(answer)].reverse().find((seg) => (seg.kind === "format" || seg.kind === "skill") && seg.done);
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
      if ((e as Error)?.name !== "AbortError") {
        setError({ code: "network", message: "החיבור נקטע. אפשר ללחוץ על 'תשובה חדשה' או לכתוב 'תמשיך'." });
      }
      if (activeRef.current === id) setMessages(answer.trim() ? [...next, reply()] : next);
    } finally {
      setBusy(false);
      abortRef.current = null;
      if (answer.trim()) persist(id, [...next, reply()]);
    }
  }

  /** The answer the user brought back from their subscription replaces the handoff card. */
  function acceptHandoff(index: number, text: string) {
    const answer = text.trim();
    if (!answer || busy) return;
    const all = messages.map((m, i): Msg => (i === index ? { role: "model", text: answer } : m));
    setMessages(all);
    setError(null);
    jumpRef.current = true;
    if (activeRef.current) persist(activeRef.current, all);
  }

  function stop() {
    autoRef.current = null;
    abortRef.current?.abort();
  }

  /** Drops the last answer and asks again with the same history. */
  function regenerate() {
    if (busy) return;
    const lastUser = messages.map((m) => m.role).lastIndexOf("user");
    if (lastUser < 0) return;
    void send(messages[lastUser].text, { auto: messages[lastUser].auto, base: messages.slice(0, lastUser) });
  }

  function startEdit(i: number) {
    if (busy) return;
    setEditing(i);
    setInput(messages[i].text);
    window.setTimeout(() => {
      const ta = taRef.current;
      if (!ta) return;
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
    }, 30);
  }

  function submit() {
    if (editing !== null) void send(input, { base: messages.slice(0, editing) });
    else void send(input);
  }

  async function rename(id: string, title: string) {
    const t = title.trim().slice(0, 120);
    if (!t) return;
    setConvs((prev) => prev.map((c) => (c.id === id ? { ...c, title: t } : c)));
    const local = cacheRef.current.convs.find((c) => c.id === id);
    if (local) local.title = t;
    commitCache();
    if (cloudRef.current) {
      await authFetch(`/api/os/conversations/${id}`, { method: "PATCH", body: JSON.stringify({ title: t }) }).catch(() => null);
    }
  }

  async function remove(id: string) {
    setConvs((prev) => prev.filter((c) => c.id !== id));
    cacheRef.current.convs = cacheRef.current.convs.filter((c) => c.id !== id);
    if (activeRef.current === id) newChat();
    else commitCache();
    if (cloudRef.current) {
      await authFetch(`/api/os/conversations/${id}`, { method: "DELETE" }).catch(() => null);
    }
  }

  const lastModel = messages.length && messages[messages.length - 1].role === "model" ? messages.length - 1 : -1;
  const signedIn = Boolean(status?.signedIn);

  const sidebar = (
    <ConversationList
      convs={convs}
      activeId={activeId}
      cloud={cloud}
      onNew={newChat}
      onOpen={(id) => void openConv(id)}
      onRename={(id, t) => void rename(id, t)}
      onDelete={(id) => void remove(id)}
    />
  );

  return (
    <section className="os-panel relative overflow-clip rounded-[28px]" dir="rtl" aria-label={V.name}>
      <div className="pointer-events-none absolute -top-24 right-10 h-56 w-80 rounded-full bg-[#ff7a45]/20 blur-[90px]" aria-hidden />
      <div className="pointer-events-none absolute -bottom-24 left-0 h-48 w-72 rounded-full bg-[#ffb35c]/10 blur-[90px]" aria-hidden />

      <div className="relative flex">
        {signedIn && (
          <aside className="hidden w-[264px] shrink-0 border-l border-[#ff7a45]/12 bg-black/25 lg:flex lg:flex-col">{sidebar}</aside>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Header */}
          <div className="relative flex flex-wrap items-center gap-3 border-b border-[#ff7a45]/12 px-4 py-4 sm:px-6">
            {signedIn && (
              <button
                type="button"
                onClick={() => setDrawer(true)}
                className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-white/[0.1] text-white/60 transition hover:border-[#ff7a45]/35 hover:text-white lg:hidden"
                aria-label="השיחות שלי"
                title="השיחות שלי"
              >
                <PanelRight className="size-4" />
              </button>
            )}
            <span className="relative flex size-11 shrink-0 items-center justify-center">
              <span className="absolute inset-0 animate-[spin_9s_linear_infinite] rounded-2xl bg-[conic-gradient(from_0deg,#ff7a45,#ffb35c,#ffe0a8,#ff7a45)] opacity-90 blur-[1px]" aria-hidden />
              <span className="relative flex size-[40px] items-center justify-center rounded-[14px] bg-[#120d0a]">
                <Sparkles className="size-5 text-[#ffb08a]" />
              </span>
            </span>
            <div className="min-w-0 flex-1 [font-family:var(--font-heebo),sans-serif]">
              <h2 className="text-[18px] font-extrabold leading-tight text-white sm:text-[20px]">{V.name}</h2>
              <p className="truncate text-[12px] text-white/45">
                {activeId ? convs.find((c) => c.id === activeId)?.title || V.tagline : V.tagline}
              </p>
            </div>
            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
              {signedIn && (
                <ModelPicker data={models} value={model} onChange={chooseModel} onConnect={(tab) => setHub(tab ?? parseModelId(model)?.provider ?? "openrouter")} />
              )}
              {signedIn && (
                <button
                  type="button"
                  onClick={() => setHub(parseModelId(model)?.provider ?? (connected ? "gemini" : "openrouter"))}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-[12px] font-semibold transition [font-family:var(--font-heebo),sans-serif] ${
                    connected
                      ? "border-[#ff7a45]/30 bg-[#ff7a45]/[0.08] text-[#ffb08a] hover:bg-[#ff7a45]/[0.14]"
                      : "border-[#ff7a45]/50 bg-gradient-to-r from-[#ff7a45]/20 to-[#ffb35c]/10 text-white hover:from-[#ff7a45]/30"
                  }`}
                >
                  <KeyRound className="size-3.5" />
                  {connected || (models && Object.values(models.providers).some((p) => p.connected)) ? "הספקים שלי" : "חבר ספק / מנוי"}
                </button>
              )}
              {signedIn && (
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
              {signedIn && model === AUTO_MODEL && !connected && status?.taste?.available && (
                <span className="inline-flex h-9 items-center rounded-full border border-white/[0.1] px-3 text-[12px] text-white/50 [font-family:var(--font-heebo),sans-serif]">
                  טעימה: נותרו {status.taste.remaining} היום
                </span>
              )}
              {(level || status?.level) && signedIn && (
                <span className="hidden h-9 items-center rounded-full border border-white/[0.08] px-3 text-[11px] text-white/40 sm:inline-flex [font-family:var(--font-heebo),sans-serif]">
                  {level || status?.level}
                </span>
              )}
              {signedIn && (
                <button
                  type="button"
                  onClick={newChat}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/[0.1] px-3 text-[12px] font-semibold text-white/60 transition hover:border-[#ff7a45]/35 hover:text-white lg:hidden [font-family:var(--font-heebo),sans-serif]"
                >
                  <Plus className="size-3.5" /> שיחה חדשה
                </button>
              )}
            </div>
          </div>

          {/* Conversation */}
          <div
            ref={listRef}
            className="relative min-h-[300px] px-4 py-5 sm:px-6 lg:h-[min(680px,calc(100svh-300px))] lg:overflow-y-auto"
          >
            {loadingConv && !messages.length ? (
              <div className="flex items-center justify-center gap-2 py-16 text-[13px] text-white/45 [font-family:var(--font-heebo),sans-serif]">
                <RefreshCw className="size-4 animate-spin" /> טוענים את השיחה…
              </div>
            ) : messages.length === 0 ? (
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
                      disabled={busy || !signedIn}
                      className="academy-card os-card rounded-2xl border border-white/[0.08] px-4 py-3 text-right text-[13px] leading-relaxed text-white/70 transition hover:text-white disabled:opacity-50 [font-family:var(--font-heebo),sans-serif]"
                    >
                      {s}
                    </button>
                  ))}
                </div>
                {signedIn && convs.length > 0 && (
                  <p className="mt-6 text-[12px] text-white/35 [font-family:var(--font-heebo),sans-serif]">
                    {convs.length} שיחות שמורות. אפשר לחזור לכל אחת מהן מהרשימה.
                  </p>
                )}
              </div>
            ) : (
              <div className="mx-auto max-w-3xl space-y-5">
                {messages.map((m, i) =>
                  m.role === "user" && m.auto ? (
                    <div key={i} data-msg="user" className="flex scroll-mt-28 justify-center">
                      <span className="os-fade inline-flex items-center gap-1.5 rounded-full border border-[#e8c87a]/30 bg-[#e8c87a]/[0.07] px-3 py-1 text-[12px] font-semibold text-[#ffe2a8] [font-family:var(--font-heebo),sans-serif]">
                        <Sparkles className="size-3.5" /> פרו: משלים אוטומטית לרמת 10
                      </span>
                    </div>
                  ) : m.role === "user" ? (
                    <UserMessage
                      key={i}
                      text={m.text}
                      editing={editing === i}
                      canEdit={!busy}
                      onEdit={() => startEdit(i)}
                    />
                  ) : m.handoff && !m.text ? (
                    <HandoffCard
                      key={i}
                      pkg={m.handoff.package}
                      target={m.handoff.target}
                      disabled={busy}
                      onAnswer={(t) => acceptHandoff(i, t)}
                    />
                  ) : (
                    <AssistantMessage
                      key={i}
                      thinking={V.thinking}
                      stages={V.stages}
                      startedAt={thinkStart}
                      thoughts={m.thoughts}
                      thinkMs={m.thinkMs}
                      text={m.text}
                      streaming={busy && i === lastModel}
                      interactive={!busy && i === lastModel}
                      isLast={i === lastModel}
                      onPick={(t) => void send(t)}
                      onRegenerate={regenerate}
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
              {(() => {
                const tab = hubTabFor(error.code, error.provider, model);
                if (!tab) return null;
                return (
                  <button
                    type="button"
                    onClick={() => setHub(tab)}
                    className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] px-3.5 text-[12px] font-bold text-[#1a0e08] [font-family:var(--font-heebo),sans-serif]"
                  >
                    <KeyRound className="size-3.5" /> {models?.providers[tab === "subscription" ? "gemini" : tab].connected ? "ניהול המפתח" : "חיבור מפתח"}
                  </button>
                );
              })()}
              {model !== AUTO_MODEL && (
                <button
                  type="button"
                  onClick={() => {
                    chooseModel(AUTO_MODEL);
                    setError(null);
                  }}
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-white/[0.14] px-3.5 text-[12px] font-bold text-white/75 [font-family:var(--font-heebo),sans-serif]"
                >
                  <Sparkles className="size-3.5" /> חזרה לאוטומטי
                </button>
              )}
              {(error.code === "network" || error.code === "empty" || error.code === "unavailable") && messages.some((m) => m.role === "user") && (
                <button
                  type="button"
                  onClick={regenerate}
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-[#ff7a45]/40 px-3.5 text-[12px] font-bold text-[#ffd2b8] [font-family:var(--font-heebo),sans-serif]"
                >
                  <RefreshCw className="size-3.5" /> לנסות שוב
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
                href={`/login?next=${V.loginNext}`}
                className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] text-[14px] font-extrabold text-[#1a0e08] [font-family:var(--font-heebo),sans-serif]"
              >
                <Lock className="size-4" /> מתחברים ומתחילים
              </a>
            ) : (
              <div className="mx-auto max-w-3xl">
                {editing !== null && (
                  <div className="mb-2 flex items-center gap-2 rounded-xl border border-[#ff7a45]/25 bg-[#ff7a45]/[0.06] px-3 py-1.5 text-[12px] text-[#ffd2b8] [font-family:var(--font-heebo),sans-serif]">
                    <Pencil className="size-3.5" />
                    <span className="flex-1">עורכים הודעה. השליחה תמשיך את השיחה מהנקודה הזאת.</span>
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(null);
                        setInput("");
                      }}
                      className="rounded-lg px-2 py-0.5 text-white/60 hover:text-white"
                    >
                      ביטול
                    </button>
                  </div>
                )}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    submit();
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
                        submit();
                      }
                      if (e.key === "Escape" && editing !== null) {
                        setEditing(null);
                        setInput("");
                      }
                    }}
                    rows={1}
                    maxLength={12000}
                    placeholder={messages.length ? "כתבו הודעה…" : V.placeholder}
                    className="max-h-[220px] min-h-[44px] flex-1 resize-none bg-transparent px-3 py-2.5 text-[16px] leading-relaxed text-white outline-none placeholder:text-white/30 [font-family:var(--font-heebo),sans-serif] sm:text-[15px]"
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
              </div>
            )}
            <p className="mt-2 text-center text-[11px] text-white/30 [font-family:var(--font-heebo),sans-serif]">
              Enter לשליחה · Shift+Enter לשורה חדשה · {V.footnote}
            </p>
          </div>
        </div>
      </div>

      {drawer && signedIn && typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-0 z-[80] lg:hidden" dir="rtl" role="dialog" aria-modal="true" aria-label="השיחות שלי">
            <button type="button" className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setDrawer(false)} aria-label="סגירה" />
            <div className="absolute inset-y-0 right-0 flex w-[86%] max-w-[340px] flex-col border-l border-[#ff7a45]/20 bg-[#0d0a08] shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#ff7a45]/12 px-4 py-3">
                <p className="text-[15px] font-extrabold text-white [font-family:var(--font-heebo),sans-serif]">השיחות שלי</p>
                <button
                  type="button"
                  onClick={() => setDrawer(false)}
                  className="inline-flex size-9 items-center justify-center rounded-xl text-white/60 hover:text-white"
                  aria-label="סגירה"
                >
                  <X className="size-4" />
                </button>
              </div>
              {sidebar}
            </div>
          </div>,
          document.body,
        )}

      {signedIn && typeof document !== "undefined" && createPortal(
        <KeyWizard
          key={wizard ? "open" : "closed"}
          open={wizard}
          onClose={() => setWizard(false)}
          connected={connected}
          last4={status?.ownKey?.last4 ?? ""}
          onChanged={() => {
            setError(null);
            void loadStatus();
            void loadModels();
          }}
        />,
        document.body,
      )}

      {signedIn && hub && (
        <ProviderHub
          data={models}
          tab={hub}
          onClose={() => setHub(null)}
          onChanged={() => {
            setError(null);
            void loadStatus();
            void loadModels();
          }}
          onPick={(id) => {
            chooseModel(id);
            setError(null);
          }}
          onOpenGeminiGuide={() => {
            setHub(null);
            setWizard(true);
          }}
        />
      )}
    </section>
  );
}

function ConversationList({
  convs,
  activeId,
  cloud,
  onNew,
  onOpen,
  onRename,
  onDelete,
}: {
  convs: ConvMeta[];
  activeId: string | null;
  cloud: boolean | null;
  onNew: () => void;
  onOpen: (id: string) => void;
  onRename: (id: string, title: string) => void;
  onDelete: (id: string) => void;
}) {
  const [q, setQ] = useState("");
  const [renaming, setRenaming] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const shown = q.trim() ? convs.filter((c) => c.title.toLowerCase().includes(q.trim().toLowerCase())) : convs;

  return (
    <div className="flex min-h-0 flex-1 flex-col [font-family:var(--font-heebo),sans-serif]">
      <div className="space-y-2 p-3">
        <button
          type="button"
          onClick={onNew}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] text-[14px] font-extrabold text-[#1a0e08] shadow-[0_10px_26px_-14px_rgba(255,122,69,0.95)] transition hover:brightness-110"
        >
          <Plus className="size-4" /> שיחה חדשה
        </button>
        {convs.length > 6 && (
          <label className="flex h-9 items-center gap-2 rounded-xl border border-white/[0.08] bg-black/30 px-3 text-white/40 focus-within:border-[#ff7a45]/40">
            <Search className="size-3.5 shrink-0" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="חיפוש בשיחות…"
              className="min-w-0 flex-1 bg-transparent text-[13px] text-white outline-none placeholder:text-white/30"
            />
          </label>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2 lg:max-h-[min(640px,calc(100svh-340px))]">
        {shown.length === 0 ? (
          <p className="px-3 py-6 text-center text-[12px] leading-relaxed text-white/35">
            {convs.length ? "לא נמצאו שיחות" : "עוד אין שיחות. כל שיחה שתתחילו תישמר כאן."}
          </p>
        ) : (
          <ul className="space-y-1">
            {shown.map((c) => {
              const active = c.id === activeId;
              return (
                <li key={c.id}>
                  {renaming === c.id ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        onRename(c.id, draft);
                        setRenaming(null);
                      }}
                      className="flex items-center gap-1 rounded-xl border border-[#ff7a45]/40 bg-black/40 p-1"
                    >
                      <input
                        autoFocus
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        onBlur={() => {
                          onRename(c.id, draft);
                          setRenaming(null);
                        }}
                        onKeyDown={(e) => e.key === "Escape" && setRenaming(null)}
                        maxLength={120}
                        className="min-w-0 flex-1 bg-transparent px-2 py-1.5 text-[13px] text-white outline-none"
                      />
                    </form>
                  ) : (
                    <div
                      className={`group relative flex items-center rounded-xl transition ${
                        active ? "bg-[#ff7a45]/[0.12] ring-1 ring-[#ff7a45]/30" : "hover:bg-white/[0.04]"
                      }`}
                    >
                      <button type="button" onClick={() => onOpen(c.id)} className="flex min-w-0 flex-1 items-start gap-2 px-3 py-2.5 text-right">
                        <MessageSquare className={`mt-0.5 size-3.5 shrink-0 ${active ? "text-[#ff9a6c]" : "text-white/30"}`} />
                        <span className="min-w-0 flex-1">
                          <span className={`block truncate text-[13px] ${active ? "font-bold text-white" : "text-white/75"}`}>{c.title}</span>
                          <span className="block text-[11px] text-white/30">{ago(c.updatedAt)}</span>
                        </span>
                      </button>
                      <div className={`flex shrink-0 items-center gap-0.5 pl-1.5 ${confirmDel === c.id ? "" : "lg:opacity-0 lg:group-hover:opacity-100 lg:focus-within:opacity-100"}`}>
                        {confirmDel === c.id ? (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                onDelete(c.id);
                                setConfirmDel(null);
                              }}
                              className="rounded-lg bg-red-500/20 px-2 py-1 text-[11px] font-bold text-red-200 hover:bg-red-500/30"
                            >
                              למחוק
                            </button>
                            <button type="button" onClick={() => setConfirmDel(null)} className="rounded-lg px-1.5 py-1 text-[11px] text-white/50 hover:text-white">
                              לא
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setDraft(c.title);
                                setRenaming(c.id);
                              }}
                              className="inline-flex size-7 items-center justify-center rounded-lg text-white/40 hover:bg-white/[0.06] hover:text-white"
                              aria-label="שינוי שם"
                              title="שינוי שם"
                            >
                              <Pencil className="size-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDel(c.id)}
                              className="inline-flex size-7 items-center justify-center rounded-lg text-white/40 hover:bg-red-500/10 hover:text-red-200"
                              aria-label="מחיקה"
                              title="מחיקה"
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="flex items-center gap-1.5 border-t border-white/[0.06] px-4 py-2.5 text-[11px] text-white/35">
        {cloud ? <Cloud className="size-3.5 text-[#ff9a6c]" /> : <CloudOff className="size-3.5" />}
        {cloud ? "נשמר בחשבון, זמין מכל מכשיר" : cloud === false ? "נשמר במכשיר הזה" : "שומרים את השיחות…"}
      </div>
    </div>
  );
}

function MessageActions({ text, children }: { text: string; children?: React.ReactNode }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-1 text-white/35">
      <button
        type="button"
        onClick={async () => {
          if (await copyPlainText(text)) {
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1400);
          }
        }}
        className="inline-flex size-7 items-center justify-center rounded-lg transition hover:bg-white/[0.06] hover:text-white"
        aria-label="העתקה"
        title="העתקה"
      >
        {copied ? <Check className="size-3.5 text-[#ff9a6c]" /> : <Copy className="size-3.5" />}
      </button>
      {children}
    </div>
  );
}

function UserMessage({ text, editing, canEdit, onEdit }: { text: string; editing: boolean; canEdit: boolean; onEdit: () => void }) {
  return (
    <div data-msg="user" className="group flex scroll-mt-28 flex-col items-start gap-1">
      <div
        className={`max-w-[88%] whitespace-pre-wrap break-words rounded-2xl rounded-tr-md border px-4 py-2.5 text-[14px] leading-relaxed text-white [font-family:var(--font-heebo),sans-serif] sm:max-w-[75%] ${
          editing
            ? "border-[#ffb35c]/60 bg-[#ff7a45]/[0.18]"
            : "border-[#ff7a45]/25 bg-gradient-to-b from-[#ff7a45]/[0.14] to-[#ff7a45]/[0.06]"
        }`}
      >
        {text}
      </div>
      <div className="opacity-100 transition lg:opacity-0 lg:group-hover:opacity-100 lg:focus-within:opacity-100">
        <MessageActions text={text}>
          {canEdit && (
            <button
              type="button"
              onClick={onEdit}
              className="inline-flex size-7 items-center justify-center rounded-lg transition hover:bg-white/[0.06] hover:text-white"
              aria-label="עריכה"
              title="עריכה ושליחה מחדש"
            >
              <Pencil className="size-3.5" />
            </button>
          )}
        </MessageActions>
      </div>
    </div>
  );
}

/** Latest "**Heading**" a thought summary opened with, used as the live step title. */
function thoughtSteps(thoughts: string): string[] {
  const steps: string[] = [];
  for (const m of thoughts.matchAll(/\*\*([^*\n]{3,90})\*\*/g)) steps.push(m[1].trim());
  return steps;
}

function useElapsed(from: number, running: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const t = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(t);
  }, [running]);
  return from ? Math.max(0, now - from) : 0;
}

function seconds(ms: number): string {
  const s = Math.max(1, Math.round(ms / 1000));
  return s < 60 ? `${s} שניות` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")} דקות`;
}

/** Animated core: a rotating conic ring around a breathing spark. */
function ThinkingOrb({ active }: { active: boolean }) {
  return (
    <span className="relative inline-flex size-7 shrink-0 items-center justify-center" aria-hidden>
      <span
        className={`absolute inset-0 rounded-full opacity-90 ${active ? "animate-[omek-orb-spin_2.4s_linear_infinite]" : ""}`}
        style={{
          background: "conic-gradient(from 0deg, #ff7a45, #ffb86b, #c084fc, #60a5fa, #ff7a45)",
          WebkitMask: "radial-gradient(farthest-side, transparent calc(100% - 2.5px), #000 calc(100% - 2px))",
          mask: "radial-gradient(farthest-side, transparent calc(100% - 2.5px), #000 calc(100% - 2px))",
        }}
      />
      <span
        className={`absolute inset-[5px] rounded-full bg-[radial-gradient(circle_at_35%_30%,#ffd2b0,#ff8a4c_45%,#7c3aed_100%)] ${
          active ? "animate-[omek-orb-breathe_1.6s_ease-in-out_infinite]" : "opacity-70"
        }`}
      />
      {active && <span className="absolute inset-[-6px] rounded-full bg-[#ff8a4c]/20 blur-md animate-[omek-orb-breathe_1.6s_ease-in-out_infinite]" />}
    </span>
  );
}

function ThinkingPanel({
  thoughts,
  thinkMs,
  startedAt,
  live,
  label,
  stages,
}: {
  thoughts?: string;
  thinkMs?: number;
  startedAt: number;
  live: boolean;
  label: string;
  stages: readonly string[];
}) {
  const [open, setOpen] = useState(false);
  const elapsed = useElapsed(startedAt, live);
  const steps = useMemo(() => thoughtSteps(thoughts ?? ""), [thoughts]);
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = bodyRef.current;
    if (el && live) el.scrollTop = el.scrollHeight;
  }, [thoughts, live]);

  if (!live && !thoughts) return null;

  const stage = stages[Math.min(stages.length - 1, Math.floor(elapsed / 4500))];
  const title = live ? steps[steps.length - 1] ?? stage : `חשב במשך ${seconds(thinkMs ?? 0)}`;
  const clean = (thoughts ?? "").replace(/\*\*([^*\n]+)\*\*/g, "$1").trim();
  const showBody = live ? Boolean(clean) : open;

  return (
    <div className="max-w-full" aria-live="polite">
      <button
        type="button"
        onClick={() => !live && clean && setOpen((v) => !v)}
        className={`group/think flex max-w-full items-center gap-2.5 rounded-xl py-1 text-start ${!live && clean ? "cursor-pointer" : "cursor-default"}`}
        aria-expanded={!live ? open : undefined}
      >
        <ThinkingOrb active={live} />
        <span className="min-w-0">
          <span
            className={`block truncate text-[13.5px] font-medium [font-family:var(--font-heebo),sans-serif] ${
              live
                ? "bg-[linear-gradient(90deg,rgba(255,255,255,0.45)_0%,#fff_45%,#ffb27a_55%,rgba(255,255,255,0.45)_100%)] bg-[length:220%_100%] bg-clip-text text-transparent animate-[omek-shimmer_2.2s_linear_infinite]"
                : "text-white/55 group-hover/think:text-white/80"
            }`}
            dir="auto"
          >
            {title}
          </span>
          {live && (
            <span className="block text-[11px] tabular-nums text-white/35 [font-family:var(--font-heebo),sans-serif]">
              {label} · {seconds(elapsed)}
            </span>
          )}
        </span>
        {!live && clean && (
          <ChevronDown className={`size-3.5 shrink-0 text-white/40 transition ${open ? "rotate-180" : ""}`} />
        )}
      </button>
      {showBody && (
        <div
          ref={bodyRef}
          dir="auto"
          className={`mt-2 overflow-y-auto whitespace-pre-wrap border-s-2 border-[#ff9a6c]/30 ps-3 text-[12.5px] leading-relaxed text-white/45 [font-family:var(--font-heebo),sans-serif] ${
            live ? "max-h-28 [mask-image:linear-gradient(to_bottom,transparent,#000_35%)]" : "max-h-72"
          }`}
        >
          {clean}
        </div>
      )}
    </div>
  );
}

function AssistantMessage({
  text,
  thinking,
  stages,
  startedAt,
  thoughts,
  thinkMs,
  streaming,
  interactive,
  isLast,
  onPick,
  hint,
  onRegenerate,
}: {
  thinking: string;
  stages: readonly string[];
  startedAt: number;
  thoughts?: string;
  thinkMs?: number;
  text: string;
  streaming: boolean;
  interactive: boolean;
  isLast: boolean;
  onPick: (t: string) => void;
  hint?: string;
  onRegenerate: () => void;
}) {
  const improve = interactive ? onPick : undefined;
  const segments = useMemo(() => parse(text), [text]);
  if (!text) {
    return (
      <div className="py-1">
        <ThinkingPanel thoughts={thoughts} startedAt={startedAt} live={streaming} label={thinking} stages={stages} />
      </div>
    );
  }
  return (
    <div className="group space-y-3">
      {thoughts && <ThinkingPanel thoughts={thoughts} thinkMs={thinkMs} startedAt={startedAt} live={false} label={thinking} stages={stages} />}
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
      {streaming ? (
        <span className="inline-block h-4 w-1.5 animate-pulse rounded-sm bg-[#ff9a6c]" aria-hidden />
      ) : (
        <div className={isLast ? "" : "opacity-100 transition lg:opacity-0 lg:group-hover:opacity-100 lg:focus-within:opacity-100"}>
          <MessageActions text={text}>
            {isLast && (
              <button
                type="button"
                onClick={onRegenerate}
                className="inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] transition hover:bg-white/[0.06] hover:text-white [font-family:var(--font-heebo),sans-serif]"
                title="תשובה חדשה לאותה שאלה"
              >
                <RefreshCw className="size-3.5" /> תשובה חדשה
              </button>
            )}
          </MessageActions>
        </div>
      )}
    </div>
  );
}

function CodeBlock({ lang, code }: { lang: string; code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-black/50">
      <div className="flex items-center justify-between border-b border-white/[0.06] px-3 py-1.5 text-[11px] text-white/40">
        <span dir="ltr" className="font-mono">{lang || "code"}</span>
        <button
          type="button"
          onClick={async () => {
            if (await copyPlainText(code)) {
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1400);
            }
          }}
          className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 transition hover:bg-white/[0.06] hover:text-white [font-family:var(--font-heebo),sans-serif]"
        >
          {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
          {copied ? "הועתק" : "העתקה"}
        </button>
      </div>
      <pre dir="ltr" className="max-h-[420px] overflow-auto px-3 py-3 text-left font-mono text-[12.5px] leading-[1.7] text-white/85">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function RichText({ text, interactive, onPick }: { text: string; interactive: boolean; onPick: (t: string) => void }) {
  const lines = text.split("\n");
  const nodes: React.ReactNode[] = [];
  let options: string[] = [];
  let ideas: string[] = [];
  let fence: { lang: string; lines: string[] } | null = null;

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
    const fenceMark = line.match(/^\s*```\s*([\w+#.-]*)\s*$/);
    if (fence) {
      if (fenceMark) {
        nodes.push(<CodeBlock key={`c${i}`} lang={fence.lang} code={fence.lines.join("\n")} />);
        fence = null;
      } else {
        fence.lines.push(raw);
      }
      return;
    }
    if (fenceMark) {
      flush(String(i));
      fence = { lang: fenceMark[1] || "", lines: [] };
      return;
    }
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
  // A fence still open while streaming renders as code so far.
  const open = fence as { lang: string; lines: string[] } | null;
  if (open) nodes.push(<CodeBlock key="c-open" lang={open.lang} code={open.lines.join("\n")} />);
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
