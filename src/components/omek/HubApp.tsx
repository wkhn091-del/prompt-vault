"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUp,
  Bell,
  Check,
  ChevronDown,
  Copy,
  Download,
  ImagePlus,
  Loader2,
  Menu,
  Mic,
  MicOff,
  Paperclip,
  PenLine,
  Plug,
  Plus,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from "lucide-react";
import { authFetch } from "@/lib/auth-fetch";
import type { ModelsResponse } from "@/lib/omek/ai/model-options";
import { probeBridge, type BridgeProvider, type BridgeState } from "@/lib/omek/council-client";
import { HubError, hubFetch, streamBridge, streamCloud, streamWorkspace, uploadImage, type AskFn } from "@/lib/omek/hub/client";
import { HUB_AGENTS, HUB_LIMITS, IMAGE_ENGINES, type HubChatSummary, type HubEvent, type HubMessage, type HubReminder, type ImageEngine } from "@/lib/omek/hub/types";
import { RichText } from "./CouncilDeliverable";
import { ConnectorsPanel, EnginePicker, RemindersPanel, SetupPanel, engineLabel, hubCloudOptions, type HubSetup } from "./HubPanels";
import { ProviderHub } from "./ProviderHub";
import { useOsViewer } from "./useOsViewer";

type UiMessage = HubMessage & { error?: { code: string; message: string } };
type Attachment = { id: string; url: string | null; preview: string };
type Panel = "engine" | "connectors" | "reminders" | "keys" | "setup" | null;
type PendingAsk = { label: string; detail: string; resolve: (ok: boolean) => void };

const font = "[font-family:var(--font-heebo),sans-serif]";
const PREFS = "omek-ai-prefs-v1";
const NOTIFIED = "omek-ai-notified-v1";

const SUGGESTIONS: Record<string, string[]> = {
  assistant: ["תזכיר לי מחר ב-9 בבוקר להתקשר לרואה החשבון", "תכין לי תוכנית שבועית לאימונים ותזונה", "תנסח מייל מנומס לדחיית פגישה"],
  research: ["השווה בין Next.js ל-Remix לפרויקט SaaS", "מה המגמות החמות ב-AI לעסקים קטנים?", "סכם לי איך עובד מס הכנסה לעצמאי"],
  marketing: ["כתוב 3 פוסטים לאינסטגרם לבית קפה בתל אביב", "מודעת פייסבוק לקורס דיגיטלי, 3 גרסאות", "סלוגן לסטודיו לעיצוב פנים"],
  code: ["כתוב hook של React ל-debounce עם TypeScript", "תסביר את ההבדל בין SSR ל-RSC", "כתוב סקריפט Python שמשנה גודל לכל התמונות בתיקייה"],
  creator: ["צור תמונה של חנות פרחים בוטיק בשקיעה, צילום קולנועי", "לוגו מינימליסטי לחברת קפה בשם 'עומק'", "פוסטר לאירוע מוזיקה אלקטרונית בסגנון רטרו"],
};

type Prefs = { engine: string | null; agent: string; imageEngine: ImageEngine; speak: boolean } & HubSetup;

function loadPrefs(): Prefs {
  const base: Prefs = { engine: null, agent: "assistant", imageEngine: "auto", speak: false, instructions: "", skills: [], team: [], workspace: "", computer: false };
  try {
    const saved = JSON.parse(localStorage.getItem(PREFS) ?? "{}") as Partial<Prefs>;
    return {
      ...base,
      ...saved,
      skills: Array.isArray(saved.skills) ? saved.skills.slice(0, 6) : [],
      team: Array.isArray(saved.team) ? saved.team.slice(0, 3) : [],
      instructions: typeof saved.instructions === "string" ? saved.instructions : "",
      workspace: typeof saved.workspace === "string" ? saved.workspace : "",
      computer: Boolean(saved.computer),
    };
  } catch {
    return base;
  }
}

function applyEvent(m: UiMessage, e: HubEvent): UiMessage {
  if (e.t === "text") return { ...m, text: m.text + e.d };
  if (e.t === "model") return { ...m, model: e.label };
  if (e.t === "media") return { ...m, media: [...(m.media ?? []).filter((x) => x.url !== e.media.url), e.media] };
  if (e.t === "tool") return { ...m, tools: [...(m.tools ?? []).filter((t) => t.id !== e.tool.id), e.tool] };
  if (e.t === "error") return { ...m, error: { code: e.code, message: e.message } };
  return m;
}

function plain(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[#*_`>|[\]()-]/g, " ")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function speak(text: string, onEnd?: () => void) {
  if (typeof speechSynthesis === "undefined") return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(plain(text).slice(0, 4000));
  const hebrew = /[\u0590-\u05FF]/.test(text);
  u.lang = hebrew ? "he-IL" : "en-US";
  const voice = speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith(hebrew ? "he" : "en"));
  if (voice) u.voice = voice;
  u.onend = () => onEnd?.();
  speechSynthesis.speak(u);
}

type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
};

function recognitionCtor(): (new () => Recognition) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function HubApp() {
  const viewer = useOsViewer();
  const [prefs, setPrefs] = useState<Prefs>({ engine: null, agent: "assistant", imageEngine: "auto", speak: false, instructions: "", skills: [], team: [], workspace: "", computer: false });
  const [models, setModels] = useState<ModelsResponse | null>(null);
  const [bridge, setBridge] = useState<BridgeState>({ status: "checking" });
  const [chats, setChats] = useState<HubChatSummary[]>([]);
  const [chatId, setChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [input, setInput] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [busy, setBusy] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
  const [drawer, setDrawer] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [reminders, setReminders] = useState<HubReminder[]>([]);
  const [due, setDue] = useState<HubReminder | null>(null);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState<number | null>(null);
  const [copied, setCopied] = useState<number | null>(null);
  const [imageMode, setImageMode] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [pending, setPending] = useState<PendingAsk | null>(null);

  const pendingRef = useRef<PendingAsk | null>(null);

  const askUser: AskFn = (ask) =>
    new Promise((resolve) => {
      const next = { label: ask.label, detail: ask.detail, resolve };
      pendingRef.current = next;
      setPending(next);
    });

  const answerAsk = (ok: boolean) => {
    pendingRef.current?.resolve(ok);
    pendingRef.current = null;
    setPending(null);
  };

  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const recRef = useRef<Recognition | null>(null);
  const stickRef = useRef(true);

  // The page is behind the auth middleware, so a "signed out" answer is usually a blip: ask once more.
  const [recheck, setRecheck] = useState<boolean | null>(null);
  useEffect(() => {
    if (!viewer.ready || viewer.signedIn) return;
    let alive = true;
    const t = window.setTimeout(() => {
      authFetch("/api/os/me", { cache: "no-store" })
        .then((r) => (r.ok ? (r.json() as Promise<{ signedIn?: boolean }>) : { signedIn: false }))
        .then((b) => alive && setRecheck(Boolean(b.signedIn)))
        .catch(() => alive && setRecheck(false));
    }, 1200);
    return () => {
      alive = false;
      window.clearTimeout(t);
    };
  }, [viewer.ready, viewer.signedIn]);
  const signedIn = viewer.ready && (viewer.signedIn || recheck === true);
  const signedOut = viewer.ready && !viewer.signedIn && recheck === false;

  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((t) => (t === msg ? null : t)), 4200);
  }, []);

  const savePrefs = (patch: Partial<Prefs>) =>
    setPrefs((p) => {
      const next = { ...p, ...patch };
      try {
        localStorage.setItem(PREFS, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });

  /* ---------- loading ---------- */

  const loadModels = useCallback(() => {
    authFetch("/api/os/models", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<ModelsResponse>) : null))
      .then((m) => m && setModels(m))
      .catch(() => undefined);
  }, []);

  const loadChats = useCallback(() => {
    hubFetch<{ chats: HubChatSummary[] }>("/api/os/hub/chats")
      .then((r) => setChats(r.chats))
      .catch(() => undefined);
  }, []);

  const loadReminders = useCallback(() => {
    hubFetch<{ reminders: HubReminder[] }>("/api/os/hub/reminders")
      .then((r) => setReminders(r.reminders))
      .catch(() => undefined);
  }, []);

  const refreshBridge = useCallback(() => {
    setBridge({ status: "checking" });
    void probeBridge(true).then(setBridge);
  }, []);

  useEffect(() => {
    // localStorage only exists after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPrefs(loadPrefs());
    void probeBridge().then(setBridge);
    const q = new URLSearchParams(window.location.search);
    const ok = q.get("connected");
    const bad = q.get("connect_error");
    if (ok) notify(`${ok} מחובר. הכלים שלו זמינים עכשיו בצ׳אט.`);
    if (bad) {
      notify(bad === "denied" ? "ההתחברות בוטלה." : "ההתחברות לא הושלמה. נסו שוב מחלון החיבורים.");
      setPanel("connectors");
    }
    if (ok || bad) window.history.replaceState(null, "", "/ai");
  }, [notify]);

  useEffect(() => {
    if (!signedIn) return;
    loadModels();
    loadChats();
    loadReminders();
    const t = window.setInterval(loadReminders, 120_000);
    return () => window.clearInterval(t);
  }, [signedIn, loadModels, loadChats, loadReminders]);

  /* ---------- reminders: in-app + system notification ---------- */

  useEffect(() => {
    if (!reminders.length) return;
    const check = () => {
      let seen: string[] = [];
      try {
        seen = JSON.parse(localStorage.getItem(NOTIFIED) ?? "[]") as string[];
      } catch {
        seen = [];
      }
      const now = Date.now();
      const hit = reminders.find((r) => !r.done && new Date(r.dueAt).getTime() <= now && !seen.includes(r.id));
      if (!hit) return;
      localStorage.setItem(NOTIFIED, JSON.stringify([...seen, hit.id].slice(-200)));
      setDue(hit);
      if (typeof Notification !== "undefined" && Notification.permission === "granted") {
        try {
          new Notification("תזכורת · Omek AI", { body: hit.text, tag: hit.id });
        } catch {
          /* mobile browsers need a service worker for this */
        }
      }
    };
    check();
    const t = window.setInterval(check, 20_000);
    return () => window.clearInterval(t);
  }, [reminders]);

  /* ---------- scrolling ---------- */

  useEffect(() => {
    const el = scrollRef.current;
    if (el && stickRef.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const onScroll = () => {
    const el = scrollRef.current;
    if (el) stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
  };

  /* ---------- engine ---------- */

  const engine = useMemo(() => {
    // First visit: prefer the user's own subscription when the bridge is up.
    const sub = bridge.status === "online" ? (bridge.models.find((m) => m.provider === "claude") ?? bridge.models[0]) : null;
    const id = prefs.engine ?? (sub ? `bridge:${sub.provider}:${sub.model}` : "auto");
    if (id.startsWith("bridge:")) {
      if (bridge.status === "checking") return id;
      const [, provider, ...rest] = id.split(":");
      if (bridge.status === "online" && bridge.models.some((m) => m.provider === provider && m.model === rest.join(":"))) return id;
      return "auto";
    }
    if (id === "auto" || !models) return id;
    return hubCloudOptions(models).some((o) => o.id === id) ? id : "auto";
  }, [prefs.engine, bridge, models]);

  const agent = HUB_AGENTS.find((a) => a.id === prefs.agent) ?? HUB_AGENTS[0];

  /* ---------- chats ---------- */

  const newChat = () => {
    abortRef.current?.abort();
    setChatId(null);
    setMessages([]);
    setAttachments([]);
    setDrawer(false);
    inputRef.current?.focus();
  };

  const openChat = async (id: string) => {
    abortRef.current?.abort();
    setDrawer(false);
    try {
      const { chat } = await hubFetch<{ chat: { id: string; agent: string; engine: string | null; messages: HubMessage[] } }>(`/api/os/hub/chats/${id}`);
      setChatId(chat.id);
      setMessages(chat.messages);
      if (HUB_AGENTS.some((a) => a.id === chat.agent)) savePrefs({ agent: chat.agent });
      stickRef.current = true;
    } catch (e) {
      notify((e as Error).message);
    }
  };

  const removeChat = async (id: string) => {
    if (!window.confirm("למחוק את השיחה?")) return;
    await hubFetch(`/api/os/hub/chats/${id}`, { method: "DELETE" }).catch(() => undefined);
    if (id === chatId) newChat();
    loadChats();
  };

  const persist = async (list: UiMessage[], id: string | null) => {
    const clean: HubMessage[] = list
      .filter((m) => m.text.trim() || m.images?.length || m.media?.length || m.tools?.length)
      .map(({ role, text, images, media, tools, model }) => ({ role, text, images, media, tools, model }));
    if (!clean.length) return;
    try {
      const { chat } = await hubFetch<{ chat: HubChatSummary }>("/api/os/hub/chats", {
        method: "POST",
        body: JSON.stringify({ id, agent: prefs.agent, engine, messages: clean.slice(-HUB_LIMITS.messagesPerChat) }),
      });
      setChatId(chat.id);
      setChats((cs) => [chat, ...cs.filter((c) => c.id !== chat.id)]);
    } catch {
      /* the chat stays on screen; saving retries on the next message */
    }
  };

  /* ---------- sending ---------- */

  const send = async (override?: { text: string; images: string[]; base: UiMessage[] }) => {
    if (busy) return;
    const uploading = attachments.some((a) => !a.url);
    if (!override && uploading) {
      notify("רגע, התמונות עוד עולות…");
      return;
    }
    const raw = override?.text ?? input.trim();
    const images = override?.images ?? attachments.map((a) => a.url!).filter(Boolean);
    if (!raw && !images.length) return;
    const text = !override && imageMode && raw ? `צור תמונה: ${raw}` : raw;
    if (text.length > HUB_LIMITS.messageChars) {
      notify("ההודעה ארוכה מדי");
      return;
    }
    const base = override?.base ?? messages;
    const user: UiMessage = { role: "user", text, ...(images.length ? { images } : {}) };
    const history = [...base, user];
    let reply: UiMessage = { role: "assistant", text: "", tools: [], media: [] };
    setMessages([...history, reply]);
    const onEvent = (e: HubEvent) => {
      reply = applyEvent(reply, e);
      const next = reply;
      setMessages((ms) => [...ms.slice(0, -1), next]);
    };
    if (!override) {
      setInput("");
      setAttachments([]);
      setImageMode(false);
    }
    stickRef.current = true;
    setBusy(true);
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    const startedIn = chatId;
    try {
      let brief = prefs.instructions.trim();
      if (prefs.skills.length) {
        const loaded = await hubFetch<{ brief: string }>("/api/os/hub/skills", { method: "POST", body: JSON.stringify({ slugs: prefs.skills }), signal: ctrl.signal });
        brief = [brief, loaded.brief].filter(Boolean).join("\n\n").slice(0, 12_000);
      }
      const runEngine = async (id: string, msgs: UiMessage[], sink: (e: HubEvent) => void) => {
        if (id.startsWith("bridge:")) {
          const [, provider, ...rest] = id.split(":");
          await streamBridge({
            provider: provider as BridgeProvider,
            model: rest.join(":"),
            label: engineLabel(id, bridge, models),
            agent: prefs.agent,
            imageEngine: prefs.imageEngine,
            messages: msgs,
            brief,
            signal: ctrl.signal,
            onEvent: sink,
            ask: askUser,
          });
        } else {
          await streamCloud({ engine: id, agent: prefs.agent, imageEngine: prefs.imageEngine, messages: msgs, brief, signal: ctrl.signal, onEvent: sink, ask: askUser });
        }
      };

      const provider = engine.startsWith("bridge:") ? engine.split(":")[1] : "";
      if (prefs.computer && prefs.workspace.trim()) {
        if (provider !== "claude" && provider !== "codex") {
          onEvent({ t: "text", d: "גישה למחשב עובדת רק עם Claude Code או Codex דרך ה-Bridge. בחרו אחד מהם, או כבו את הגישה למחשב." });
        } else {
          const allowed = await askUser({
            id: "workspace",
            name: "workspace",
            label: "לאשר עבודה על המחשב בתיקייה הזו?",
            detail: prefs.workspace.trim(),
          });
          if (!allowed) onEvent({ t: "text", d: "לא אישרת גישה לתיקייה, אז לא נגעתי במחשב." });
          else {
            const [, , ...rest] = engine.split(":");
            await streamWorkspace({
              provider: provider as BridgeProvider,
              model: rest.join(":"),
              label: engineLabel(engine, bridge, models),
              workspace: prefs.workspace.trim(),
              brief,
              messages: history,
              signal: ctrl.signal,
              onEvent,
            });
          }
        }
      } else if (prefs.team.length) {
        const notes: string[] = [];
        for (const id of [engine, ...prefs.team.filter((t) => t !== engine)].slice(0, 4)) {
          onEvent({ t: "text", d: `${notes.length ? "\n\n" : ""}**${engineLabel(id, bridge, models)}**\n\n` });
          let piece = "";
          await runEngine(id, history, (e) => {
            if (e.t === "text") piece += e.d;
            onEvent(e);
          });
          notes.push(`${engineLabel(id, bridge, models)}:\n${piece}`);
        }
        onEvent({ t: "text", d: "\n\n**סיכום משותף**\n\n" });
        const summary = `סכם לתוכנית אחת משותפת לפי הדעות האלה:\n\n${notes.join("\n\n")}`.slice(0, HUB_LIMITS.messageChars);
        await runEngine(engine, [...history, { role: "user", text: summary }], onEvent);
      } else {
        await runEngine(engine, history, onEvent);
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") {
        const err = e instanceof HubError ? e : new HubError("network", "החיבור נקטע. נסו שוב.");
        onEvent({ t: "error", code: err.code, message: err.message });
      }
    } finally {
      setBusy(false);
      abortRef.current = null;
      const final = [...history, reply];
      void persist(final, startedIn);
      if (prefs.speak && reply.text.trim() && !ctrl.signal.aborted) {
        setSpeaking(final.length - 1);
        speak(reply.text, () => setSpeaking(null));
      }
      if (reply.tools?.some((t) => t.name.includes("reminder"))) loadReminders();
    }
  };

  const retry = () => {
    const ms = messages;
    const lastUser = ms.map((m) => m.role).lastIndexOf("user");
    if (lastUser < 0) return;
    const u = ms[lastUser];
    void send({ text: u.text, images: u.images ?? [], base: ms.slice(0, lastUser) });
  };

  const stop = () => {
    answerAsk(false);
    abortRef.current?.abort();
  };

  /* ---------- attachments ---------- */

  const addFiles = (files: FileList | File[]) => {
    const list = Array.from(files).filter((f) => f.type.startsWith("image/"));
    if (!list.length) return;
    const room = HUB_LIMITS.imagesPerMessage - attachments.length;
    if (room <= 0) {
      notify(`עד ${HUB_LIMITS.imagesPerMessage} תמונות בהודעה`);
      return;
    }
    for (const file of list.slice(0, room)) {
      const id = crypto.randomUUID();
      const preview = URL.createObjectURL(file);
      setAttachments((a) => [...a, { id, url: null, preview }]);
      uploadImage(file)
        .then((url) => setAttachments((a) => a.map((x) => (x.id === id ? { ...x, url } : x))))
        .catch((e: Error) => {
          setAttachments((a) => a.filter((x) => x.id !== id));
          notify(e.message);
        });
    }
  };

  const editImage = (url: string) => {
    setAttachments((a) => (a.some((x) => x.url === url) ? a : [...a, { id: crypto.randomUUID(), url, preview: url }].slice(-HUB_LIMITS.imagesPerMessage)));
    setInput((t) => t || "ערוך את התמונה: ");
    inputRef.current?.focus();
  };

  /* ---------- voice ---------- */

  const toggleMic = () => {
    if (listening) {
      recRef.current?.stop();
      return;
    }
    const Ctor = recognitionCtor();
    if (!Ctor) {
      notify("הדפדפן הזה לא תומך בהקלטה קולית. נסו Chrome או Edge.");
      return;
    }
    const rec = new Ctor();
    rec.lang = "he-IL";
    rec.continuous = true;
    rec.interimResults = true;
    const start = input ? `${input.trimEnd()} ` : "";
    let finals = "";
    rec.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finals += r[0].transcript;
        else interim += r[0].transcript;
      }
      setInput(`${start}${finals}${interim}`);
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed") notify("צריך לאשר גישה למיקרופון.");
    };
    rec.onend = () => {
      setListening(false);
      recRef.current = null;
    };
    recRef.current = rec;
    setListening(true);
    rec.start();
  };

  useEffect(() => () => recRef.current?.stop(), []);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 220)}px`;
  }, [input]);

  /* ---------- render ---------- */

  if (signedOut) {
    return (
      <div dir="rtl" className={`grid min-h-[100dvh] place-items-center bg-[#0b0908] px-6 text-center text-white ${font}`}>
        <div className="max-w-md">
          <Logo big />
          <h1 className="mt-6 text-[28px] font-black leading-tight">AI אחד שעושה הכל</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-white/60">
            צ׳אט עם Claude, GPT, Gemini ו-Grok, דרך המנוי שלכם או מפתח API. יוצר ועורך תמונות, מתחבר ל-Kolbo, Higgsfield וכל שרת MCP, ומזכיר לכם דברים. גם בטלפון.
          </p>
          <Link href="/login?next=/ai" className="mt-7 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] px-7 py-3 text-[15px] font-bold text-[#1a0e08]">
            להתחברות ולהתחלה
          </Link>
        </div>
      </div>
    );
  }

  const openReminders = reminders.filter((r) => !r.done).length;
  const empty = messages.length === 0;

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-4 pb-3 pt-4">
        <Logo />
        <button type="button" onClick={() => setDrawer(false)} aria-label="סגירה" className="grid size-9 place-items-center rounded-full text-white/55 hover:bg-white/10 lg:hidden">
          <X className="size-4" />
        </button>
      </div>
      <div className="px-3">
        <button type="button" onClick={newChat} className="flex w-full items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-[14px] font-semibold text-white hover:bg-white/[0.08]">
          <Plus className="size-4 text-[#ff9a6c]" /> שיחה חדשה
        </button>
        <label className="mt-2 flex items-center gap-2 rounded-xl border border-white/[0.07] px-3 py-1.5 text-[12px] text-white/45 sm:hidden">
          סוכן
          <select value={prefs.agent} onChange={(e) => savePrefs({ agent: e.target.value })} className="min-w-0 flex-1 bg-transparent py-1 text-[13.5px] text-white">
            {HUB_AGENTS.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <nav className="mt-4 min-h-0 flex-1 overflow-y-auto px-2" aria-label="שיחות">
        {chats.length > 0 && <p className="px-2 pb-1.5 text-[11px] font-semibold text-white/35">שיחות אחרונות</p>}
        {chats.map((c) => (
          <div key={c.id} className={`group flex items-center rounded-xl ${c.id === chatId ? "bg-white/[0.08]" : "hover:bg-white/[0.04]"}`}>
            <button type="button" onClick={() => openChat(c.id)} className="min-w-0 flex-1 truncate px-3 py-2.5 text-right text-[13.5px] text-white/80" dir="auto">
              {c.title}
            </button>
            <button type="button" onClick={() => removeChat(c.id)} aria-label="מחיקה" className="me-1 grid size-8 shrink-0 place-items-center rounded-lg text-white/30 opacity-100 hover:bg-rose-500/15 hover:text-rose-300 lg:opacity-0 lg:group-hover:opacity-100">
              <Trash2 className="size-3.5" />
            </button>
          </div>
        ))}
      </nav>
      <div className="grid gap-1 border-t border-white/[0.06] p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <SideBtn icon={<Sparkles className="size-4" />} label="הוראות, סקילים וצוות" onClick={() => setPanel("setup")} />
        <SideBtn icon={<Plug className="size-4" />} label="חיבורים (Kolbo, Higgsfield, MCP)" onClick={() => setPanel("connectors")} />
        <SideBtn icon={<Bell className="size-4" />} label={`תזכורות${openReminders ? ` · ${openReminders}` : ""}`} onClick={() => setPanel("reminders")} />
        <SideBtn icon={<Sparkles className="size-4" />} label="מפתחות API ומנויים" onClick={() => setPanel("keys")} />
        <Link href="/library" className="rounded-xl px-3 py-2 text-[12.5px] text-white/40 hover:text-white/70">
          ← חזרה ל-Omek OS
        </Link>
      </div>
    </div>
  );

  return (
    <div dir="rtl" className={`flex h-[100dvh] overflow-hidden bg-[#0b0908] text-white ${font}`}>
      <aside className="hidden w-[272px] shrink-0 border-e border-white/[0.06] bg-[#0f0d0c] lg:block">{sidebar}</aside>
      {drawer && (
        <div className="fixed inset-0 z-[110] bg-black/60 backdrop-blur-sm lg:hidden" onClick={() => setDrawer(false)}>
          <aside className="h-full w-[84vw] max-w-[320px] bg-[#0f0d0c] shadow-2xl" onClick={(e) => e.stopPropagation()}>
            {sidebar}
          </aside>
        </div>
      )}

      <section
        className="relative flex min-w-0 flex-1 flex-col"
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes("Files")) {
            e.preventDefault();
            setDragging(true);
          }
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          addFiles(e.dataTransfer.files);
        }}
      >
        <header className="flex h-14 shrink-0 items-center gap-2 border-b border-white/[0.05] px-2 pt-[env(safe-area-inset-top)] sm:px-4">
          <button type="button" onClick={() => setDrawer(true)} aria-label="תפריט" className="grid size-10 place-items-center rounded-xl text-white/70 hover:bg-white/10 lg:hidden">
            <Menu className="size-5" />
          </button>
          <button
            type="button"
            onClick={() => setPanel("engine")}
            className="flex min-w-0 items-center gap-1.5 rounded-xl px-2.5 py-2 text-[14px] font-semibold text-white hover:bg-white/[0.06]"
          >
            <span className="truncate">{engineLabel(engine, bridge, models)}</span>
            {engine.startsWith("bridge:") && <span className="hidden rounded-full bg-emerald-400/15 px-2 py-0.5 text-[10.5px] text-emerald-300 sm:inline">מנוי</span>}
            <ChevronDown className="size-4 shrink-0 text-white/45" />
          </button>
          <select
            value={prefs.agent}
            onChange={(e) => savePrefs({ agent: e.target.value })}
            aria-label="סוכן"
            className="hidden max-w-[170px] rounded-xl border border-white/10 bg-transparent px-2.5 py-1.5 text-[13px] text-white/80 sm:block"
          >
            {HUB_AGENTS.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setPanel("setup")}
            className="hidden max-w-[220px] truncate rounded-full border border-white/10 px-2.5 py-1 text-[11.5px] text-white/55 hover:bg-white/[0.06] hover:text-white/80 md:inline"
          >
            {prefs.team.length ? `צוות · ${prefs.team.length + 1}` : prefs.skills.length ? `${prefs.skills.length} סקילים` : prefs.computer ? "מחשב" : "הוראות וסקילים"}
          </button>
          <span className="ms-auto flex items-center gap-1">
            <IconBtn label={prefs.speak ? "הקראה אוטומטית פעילה" : "הקראה אוטומטית כבויה"} onClick={() => savePrefs({ speak: !prefs.speak })} active={prefs.speak}>
              {prefs.speak ? <Volume2 className="size-[18px]" /> : <VolumeX className="size-[18px]" />}
            </IconBtn>
            <IconBtn label="תזכורות" onClick={() => setPanel("reminders")} badge={openReminders || undefined}>
              <Bell className="size-[18px]" />
            </IconBtn>
            <IconBtn label="חיבורים" onClick={() => setPanel("connectors")}>
              <Plug className="size-[18px]" />
            </IconBtn>
            <IconBtn label="שיחה חדשה" onClick={newChat}>
              <PenLine className="size-[18px]" />
            </IconBtn>
          </span>
        </header>

        <div ref={scrollRef} onScroll={onScroll} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {empty ? (
            <div className="mx-auto flex min-h-full max-w-3xl flex-col justify-center px-4 py-10">
              <div className="text-center">
                <span className="inline-grid size-14 place-items-center rounded-2xl bg-gradient-to-br from-[#ff7a45] to-[#ffb35c] text-[22px] font-black text-[#1a0e08] shadow-[0_18px_50px_-18px_rgba(255,122,69,0.9)]">
                  {agent.emoji}
                </span>
                <h1 className="mt-5 text-[26px] font-black leading-tight sm:text-[32px]">במה אפשר לעזור?</h1>
                <p className="mt-2 text-[14px] text-white/50">{agent.blurb}</p>
                <p className="mt-2 text-[12.5px] text-white/35">כל פעולה מופיעה כאן, ורצה רק אחרי שתאשרו.</p>
              </div>
              <div className="mt-7 flex flex-wrap justify-center gap-2">
                {HUB_AGENTS.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => savePrefs({ agent: a.id })}
                    className={`rounded-full border px-3.5 py-2 text-[13px] font-semibold transition ${
                      a.id === agent.id ? "border-[#ff7a45]/60 bg-[#ff7a45]/15 text-[#ffcfb8]" : "border-white/10 bg-white/[0.03] text-white/65 hover:bg-white/[0.07]"
                    }`}
                  >
                    <span className="me-1.5 opacity-80">{a.emoji}</span>
                    {a.name}
                  </button>
                ))}
              </div>
              <div className="mt-6 grid gap-2 sm:grid-cols-3">
                {(SUGGESTIONS[agent.id] ?? []).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => {
                      setInput(s);
                      inputRef.current?.focus();
                    }}
                    className="rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-3 text-right text-[13px] leading-snug text-white/70 hover:border-white/15 hover:bg-white/[0.05]"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-3xl px-3 pb-6 pt-4 sm:px-5">
              {messages.map((m, i) => (
                <MessageView
                  key={i}
                  m={m}
                  last={i === messages.length - 1}
                  busy={busy && i === messages.length - 1}
                  speaking={speaking === i}
                  copied={copied === i}
                  onCopy={() => {
                    void navigator.clipboard.writeText(m.text).then(() => {
                      setCopied(i);
                      window.setTimeout(() => setCopied(null), 1500);
                    });
                  }}
                  onSpeak={() => {
                    if (speaking === i) {
                      speechSynthesis.cancel();
                      setSpeaking(null);
                    } else {
                      setSpeaking(i);
                      speak(m.text, () => setSpeaking(null));
                    }
                  }}
                  onRetry={retry}
                  onEditImage={editImage}
                  onFix={(code) => setPanel(code === "need_key" || code === "bad_key" ? "keys" : code === "bridge_offline" ? "engine" : null)}
                />
              ))}
            </div>
          )}
        </div>

        <div className="shrink-0 px-2 pb-[max(0.6rem,env(safe-area-inset-bottom))] pt-1 sm:px-4">
          <div className="mx-auto max-w-3xl">
            {pending && (
              <div className="mb-2 rounded-2xl border border-[#ff7a45]/35 bg-[#1a120e] px-4 py-3 shadow-[0_12px_40px_-24px_rgba(255,122,69,0.8)]">
                <p className="text-[13px] font-semibold text-white">לאשר את הפעולה?</p>
                <p className="mt-1 text-[13px] text-[#ffcfb8]">{pending.label}</p>
                {pending.detail && (
                  <p className="mt-1 break-all text-[12px] text-white/45" dir="ltr">
                    {pending.detail}
                  </p>
                )}
                <div className="mt-3 flex gap-2">
                  <button type="button" onClick={() => answerAsk(true)} className="rounded-full bg-[#ff7a45] px-4 py-1.5 text-[13px] font-bold text-[#1a0e08]">
                    לאשר
                  </button>
                  <button type="button" onClick={() => answerAsk(false)} className="rounded-full bg-white/10 px-4 py-1.5 text-[13px] font-semibold text-white">
                    לא עכשיו
                  </button>
                </div>
              </div>
            )}
            <div className={`rounded-[26px] border bg-[#151211] shadow-[0_-10px_40px_-20px_rgba(0,0,0,0.8)] transition ${dragging ? "border-[#ff7a45]" : "border-white/10 focus-within:border-white/20"}`}>
              {attachments.length > 0 && (
                <div className="flex gap-2 overflow-x-auto px-3 pt-3">
                  {attachments.map((a) => (
                    <div key={a.id} className="relative size-16 shrink-0 overflow-hidden rounded-xl border border-white/10">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={a.preview} alt="" className="size-full object-cover" />
                      {!a.url && (
                        <span className="absolute inset-0 grid place-items-center bg-black/55">
                          <Loader2 className="size-4 animate-spin" />
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => setAttachments((x) => x.filter((y) => y.id !== a.id))}
                        aria-label="הסרה"
                        className="absolute end-1 top-1 grid size-5 place-items-center rounded-full bg-black/75 text-white"
                      >
                        <X className="size-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <textarea
                ref={inputRef}
                value={input}
                rows={1}
                dir="auto"
                maxLength={HUB_LIMITS.messageChars}
                onChange={(e) => setInput(e.target.value)}
                onPaste={(e) => {
                  const files = Array.from(e.clipboardData.files);
                  if (files.length) {
                    e.preventDefault();
                    addFiles(files);
                  }
                }}
                onKeyDown={(e) => {
                  const touch = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
                  if (e.key === "Enter" && !e.shiftKey && !touch && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    void send();
                  }
                }}
                placeholder={imageMode ? "תארו את התמונה שתרצו…" : listening ? "מקשיב…" : `הודעה ל-${agent.name}…`}
                className="block max-h-[220px] w-full resize-none bg-transparent px-4 pb-1 pt-3.5 text-[15.5px] leading-relaxed text-white outline-none placeholder:text-white/35"
              />
              <div className="flex items-center gap-1 px-2 pb-2">
                <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => e.target.files && (addFiles(e.target.files), (e.target.value = ""))} />
                <IconBtn label="צירוף תמונה" onClick={() => fileRef.current?.click()}>
                  <Paperclip className="size-[18px]" />
                </IconBtn>
                <IconBtn label="מצב יצירת תמונה" onClick={() => setImageMode((v) => !v)} active={imageMode}>
                  <ImagePlus className="size-[18px]" />
                </IconBtn>
                <select
                  value={prefs.imageEngine}
                  onChange={(e) => savePrefs({ imageEngine: e.target.value as ImageEngine })}
                  aria-label="מנוע תמונות"
                  title={IMAGE_ENGINES.find((x) => x.id === prefs.imageEngine)?.note}
                  className="min-w-0 max-w-[132px] truncate rounded-lg bg-transparent px-1.5 py-1 text-[12px] text-white/55 hover:text-white/85 sm:max-w-none"
                >
                  {IMAGE_ENGINES.map((x) => (
                    <option key={x.id} value={x.id}>
                      🎨 {x.label}
                    </option>
                  ))}
                </select>
                <span className="ms-auto flex shrink-0 items-center gap-1">
                  <IconBtn label={listening ? "עצירת הקלטה" : "הקלטה קולית"} onClick={toggleMic} active={listening}>
                    {listening ? <MicOff className="size-[18px]" /> : <Mic className="size-[18px]" />}
                  </IconBtn>
                  {busy ? (
                    <button type="button" onClick={stop} aria-label="עצירה" className="grid size-10 place-items-center rounded-full bg-white text-black">
                      <Square className="size-3.5 fill-current" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void send()}
                      disabled={!input.trim() && !attachments.length}
                      aria-label="שליחה"
                      className="grid size-10 place-items-center rounded-full bg-gradient-to-br from-[#ff7a45] to-[#ffb35c] text-[#1a0e08] transition disabled:from-white/10 disabled:to-white/10 disabled:text-white/30"
                    >
                      <ArrowUp className="size-5" />
                    </button>
                  )}
                </span>
              </div>
            </div>
            <p className="mt-1.5 hidden text-center text-[11px] text-white/30 sm:block">שום פעולה לא רצה לפני אישור. Omek AI יכול לטעות.</p>
          </div>
        </div>

        {due && (
          <div className="absolute inset-x-3 top-16 z-[100] mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-[#ff7a45]/40 bg-[#1d1310] px-4 py-3 shadow-2xl">
            <Bell className="size-5 shrink-0 text-[#ff9a6c]" />
            <span className="min-w-0 flex-1 text-[14px] text-white" dir="auto">
              {due.text}
            </span>
            <button
              type="button"
              onClick={() => {
                void hubFetch("/api/os/hub/reminders", { method: "PATCH", body: JSON.stringify({ id: due.id, done: true }) }).then(loadReminders, () => undefined);
                setDue(null);
              }}
              className="rounded-full bg-[#ff7a45] px-3 py-1.5 text-[12px] font-bold text-[#1a0e08]"
            >
              בוצע
            </button>
            <button type="button" onClick={() => setDue(null)} aria-label="סגירה" className="text-white/50">
              <X className="size-4" />
            </button>
          </div>
        )}

        {toast && (
          <div role="status" className="pointer-events-none absolute inset-x-0 bottom-28 z-[100] flex justify-center px-4">
            <span className="rounded-full bg-white px-4 py-2 text-[13px] font-semibold text-black shadow-xl">{toast}</span>
          </div>
        )}
      </section>

      {panel === "engine" && (
        <EnginePicker
          value={engine}
          bridge={bridge}
          models={models}
          onPick={(id) => savePrefs({ engine: id })}
          onClose={() => setPanel(null)}
          onConnectKeys={() => setPanel("keys")}
          onRefreshBridge={refreshBridge}
        />
      )}
      {panel === "connectors" && <ConnectorsPanel onClose={() => setPanel(null)} onToast={notify} />}
      {panel === "reminders" && <RemindersPanel reminders={reminders} onChanged={loadReminders} onClose={() => setPanel(null)} onToast={notify} />}
      {panel === "setup" && (
        <SetupPanel
          setup={{ instructions: prefs.instructions, skills: prefs.skills, team: prefs.team, workspace: prefs.workspace, computer: prefs.computer }}
          engines={[
            ...(bridge.status === "online" ? bridge.models.map((m) => ({ id: `bridge:${m.provider}:${m.model}`, label: m.label })) : []),
            ...hubCloudOptions(models).slice(0, 12).map((o) => ({ id: o.id, label: o.id === "auto" ? "אוטומטי" : o.label })),
          ]}
          bridgeOnline={bridge.status === "online"}
          onSave={(next) => savePrefs(next)}
          onClose={() => setPanel(null)}
          onToast={notify}
        />
      )}
      {panel === "keys" && (
        <ProviderHub
          data={models}
          tab="gemini"
          onClose={() => setPanel(null)}
          onChanged={loadModels}
          onPick={(id) => {
            if (!id.startsWith("sub:")) savePrefs({ engine: id });
            setPanel(id.startsWith("sub:") ? "engine" : null);
          }}
        />
      )}
    </div>
  );
}

function Logo({ big = false }: { big?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2" dir="ltr">
      <span className={`grid place-items-center rounded-xl bg-gradient-to-br from-[#ff7a45] to-[#ffb35c] font-black text-[#1a0e08] ${big ? "size-12 text-[20px]" : "size-8 text-[14px]"}`}>✦</span>
      <span className={`font-black tracking-tight text-white ${big ? "text-[26px]" : "text-[16px]"}`}>
        Omek <span className="text-[#ff9a6c]">AI</span>
      </span>
    </span>
  );
}

function SideBtn({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-right text-[13px] text-white/70 hover:bg-white/[0.05] hover:text-white">
      <span className="text-[#ff9a6c]">{icon}</span>
      <span className="truncate">{label}</span>
    </button>
  );
}

function IconBtn({ label, onClick, children, active = false, badge }: { label: string; onClick: () => void; children: React.ReactNode; active?: boolean; badge?: number }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-pressed={active || undefined}
      className={`relative grid size-10 shrink-0 place-items-center rounded-full transition ${active ? "bg-[#ff7a45]/20 text-[#ffb35c]" : "text-white/55 hover:bg-white/[0.08] hover:text-white"}`}
    >
      {children}
      {badge ? <span className="absolute end-1 top-1 grid min-w-4 place-items-center rounded-full bg-[#ff7a45] px-1 text-[10px] font-bold text-[#1a0e08]">{badge}</span> : null}
    </button>
  );
}

function MessageView({
  m,
  last,
  busy,
  speaking,
  copied,
  onCopy,
  onSpeak,
  onRetry,
  onEditImage,
  onFix,
}: {
  m: UiMessage;
  last: boolean;
  busy: boolean;
  speaking: boolean;
  copied: boolean;
  onCopy: () => void;
  onSpeak: () => void;
  onRetry: () => void;
  onEditImage: (url: string) => void;
  onFix: (code: string) => void;
}) {
  if (m.role === "user") {
    return (
      <div className="flex justify-start py-2.5">
        <div className="max-w-[88%] sm:max-w-[78%]">
          {m.images?.length ? (
            <div className="mb-1.5 flex flex-wrap gap-1.5">
              {m.images.map((u) => (
                <a key={u} href={u} target="_blank" rel="noreferrer" className="block size-24 overflow-hidden rounded-xl border border-white/10 sm:size-28">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={u} alt="" className="size-full object-cover" />
                </a>
              ))}
            </div>
          ) : null}
          {m.text && (
            <div className="whitespace-pre-wrap break-words rounded-3xl rounded-ss-md bg-[#2a211d] px-4 py-2.5 text-[15px] leading-relaxed text-white" dir="auto">
              {m.text}
            </div>
          )}
        </div>
      </div>
    );
  }

  const thinking = busy && !m.text && !m.tools?.length && !m.media?.length && !m.error;
  return (
    <div className="group py-3">
      <div className="mb-1.5 flex items-center gap-2">
        <span className="grid size-6 place-items-center rounded-lg bg-gradient-to-br from-[#ff7a45] to-[#ffb35c] text-[11px] font-black text-[#1a0e08]">✦</span>
        {m.model && <span className="text-[11.5px] text-white/35">{m.model}</span>}
      </div>
      {m.tools?.length ? (
        <ol className="mb-3 grid gap-1.5">
          {m.tools.map((t, i) => (
            <li key={t.id} className="rounded-2xl border border-white/[0.07] bg-white/[0.025] px-3 py-2">
              <div className="flex items-center gap-2 text-[12.5px]">
                <span className="font-mono text-[10px] text-white/30">{String(i + 1).padStart(2, "0")}</span>
                {t.status === "running" || t.status === "ask" ? <Loader2 className="size-3.5 animate-spin text-[#ff9a6c]" /> : t.status === "done" ? <Check className="size-3.5 text-emerald-300" /> : <Wrench className="size-3.5 text-white/40" />}
                <span className="min-w-0 flex-1 truncate text-white/80">{t.label}</span>
                <span className="shrink-0 text-[11px] text-white/35">{t.status === "ask" ? "ממתין לאישור" : t.status === "running" ? "עובד" : t.status === "done" ? "בוצע" : t.status === "denied" ? "לא אושר" : "נכשל"}</span>
              </div>
              {(t.detail || t.note) && (
                <p className="mt-1 truncate text-[11.5px] text-white/40" dir="auto">
                  {t.note || t.detail}
                </p>
              )}
            </li>
          ))}
        </ol>
      ) : null}
      {thinking && (
        <div className="flex items-center gap-1.5 py-2" aria-label="חושב">
          <span className="size-2 animate-bounce rounded-full bg-[#ff9a6c] [animation-delay:-0.3s]" />
          <span className="size-2 animate-bounce rounded-full bg-[#ff9a6c] [animation-delay:-0.15s]" />
          <span className="size-2 animate-bounce rounded-full bg-[#ff9a6c]" />
        </div>
      )}
      {m.text && (
        <div className="text-[15px] leading-[1.75] text-white/90" dir="auto">
          <RichText text={m.text} />
          {busy && <span className="ms-0.5 inline-block h-4 w-1.5 animate-pulse rounded-sm bg-[#ff9a6c] align-middle" />}
        </div>
      )}
      {m.media?.length ? (
        <div className={`mt-3 grid gap-2 ${m.media.length > 1 ? "grid-cols-2" : "grid-cols-1"} max-w-xl`}>
          {m.media.map((md) => (
            <figure key={md.url} className="group/media relative overflow-hidden rounded-2xl border border-white/10 bg-black/40">
              {md.kind === "video" ? (
                <video src={md.url} controls playsInline className="w-full" />
              ) : (
                <a href={md.url} target="_blank" rel="noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={md.url} alt={md.alt ?? ""} className="w-full object-cover" loading="lazy" />
                </a>
              )}
              <div className="absolute end-2 top-2 flex gap-1.5 opacity-100 transition sm:opacity-0 sm:group-hover/media:opacity-100">
                {md.kind === "image" && (
                  <button type="button" onClick={() => onEditImage(md.url)} className="inline-flex items-center gap-1 rounded-full bg-black/75 px-2.5 py-1.5 text-[11.5px] font-semibold text-white backdrop-blur">
                    <PenLine className="size-3" /> עריכה
                  </button>
                )}
                <a href={md.url} download target="_blank" rel="noreferrer" aria-label="הורדה" className="grid size-7 place-items-center rounded-full bg-black/75 text-white backdrop-blur">
                  <Download className="size-3.5" />
                </a>
              </div>
            </figure>
          ))}
        </div>
      ) : null}
      {m.error && (
        <div className="mt-2 flex flex-wrap items-center gap-2 rounded-2xl border border-rose-400/25 bg-rose-500/[0.08] px-4 py-3 text-[13.5px] text-rose-100">
          <span className="min-w-0 flex-1">{m.error.message}</span>
          {["need_key", "bad_key", "bridge_offline"].includes(m.error.code) && (
            <button type="button" onClick={() => onFix(m.error!.code)} className="rounded-full bg-white/10 px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-white/15">
              {m.error.code === "bridge_offline" ? "בחירת מנוע" : "חיבור מפתח"}
            </button>
          )}
          {last && (
            <button type="button" onClick={onRetry} className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-white/15">
              <RotateCcw className="size-3.5" /> שוב
            </button>
          )}
        </div>
      )}
      {!busy && m.text && (
        <div className="mt-1.5 flex items-center gap-0.5 text-white/35 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
          <button type="button" onClick={onCopy} aria-label="העתקה" className="grid size-8 place-items-center rounded-lg hover:bg-white/[0.06] hover:text-white">
            {copied ? <Check className="size-3.5 text-emerald-300" /> : <Copy className="size-3.5" />}
          </button>
          <button type="button" onClick={onSpeak} aria-label="הקראה" className={`grid size-8 place-items-center rounded-lg hover:bg-white/[0.06] hover:text-white ${speaking ? "text-[#ff9a6c]" : ""}`}>
            {speaking ? <VolumeX className="size-3.5" /> : <Volume2 className="size-3.5" />}
          </button>
          {last && (
            <button type="button" onClick={onRetry} aria-label="תשובה חדשה" className="grid size-8 place-items-center rounded-lg hover:bg-white/[0.06] hover:text-white">
              <RotateCcw className="size-3.5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
