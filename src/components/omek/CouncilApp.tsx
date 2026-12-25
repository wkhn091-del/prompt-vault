"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Clapperboard, Code2, CornerDownLeft, Globe, History, Megaphone, RotateCcw, Square, Swords, Trash2 } from "lucide-react";
import { authFetch } from "@/lib/auth-fetch";
import type { ModelsResponse } from "@/lib/omek/ai/model-options";
import {
  COUNCIL_AGENTS,
  DELIVERABLES,
  agentById,
  buildCouncilTurn,
  manualPackage,
  replyTarget,
  roundOrder,
  type CouncilAgentId,
  type CouncilEntry,
  type DeliverableId,
} from "@/lib/omek/council";
import {
  CouncilError,
  MANUAL_TARGETS,
  cloudOptions,
  defaultSources,
  deleteSession,
  loadHistory,
  parseSource,
  probeBridge,
  saveSession,
  sourceLabel,
  sourceUsable,
  streamBridgeTurn,
  streamCloudTurn,
  type BridgeState,
  type CouncilSession,
  type SourceId,
} from "@/lib/omek/council-client";
import type { SubscriptionTarget } from "@/lib/omek/ai/model-options";
import { BridgeBar, BridgeModal } from "./CouncilBridge";
import { DeliverablePanel, RichText } from "./CouncilDeliverable";
import { HandoffCard } from "./HandoffCard";
import { OsHero, OsShell } from "./OsShell";
import { OsToast } from "./OsToast";
import { ProviderHub, type HubTab } from "./ProviderHub";

const DELIVERABLE_ICON: Record<DeliverableId, typeof Globe> = { site: Globe, video: Clapperboard, app: Code2, campaign: Megaphone };

/** One restrained warm tone per agent, so the feed reads at a glance. */
const TONE: Record<CouncilAgentId, { dot: string; text: string; ring: string; initial: string }> = {
  architect: { dot: "bg-[#ff7a45]", text: "text-[#ffb08a]", ring: "border-[#ff7a45]/40", initial: "א" },
  critic: { dot: "bg-[#d9b77a]", text: "text-[#e8cf9f]", ring: "border-[#d9b77a]/40", initial: "מ" },
  creative: { dot: "bg-[#e8a48a]", text: "text-[#f3c2ae]", ring: "border-[#e8a48a]/40", initial: "ק" },
  director: { dot: "bg-[#f3e6cf]", text: "text-[#f7eedf]", ring: "border-[#f3e6cf]/40", initial: "ב" },
};

const newId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);

type Phase = { agent: CouncilAgentId; step: number; total: number; round: number } | null;
type Manual = { entryId: string; pkg: string; target: SubscriptionTarget; resolve: (text: string) => void; reject: (e: Error) => void } | null;

/** /council: four models argue in turns and leave one working deliverable. */
export function CouncilApp() {
  const [task, setTask] = useState("");
  const [deliverable, setDeliverable] = useState<DeliverableId>("site");
  const [entries, setEntries] = useState<CouncilEntry[]>([]);
  const [round, setRound] = useState(0);
  const [phase, setPhase] = useState<Phase>(null);
  const [running, setRunning] = useState(false);
  const [note, setNote] = useState("");
  const [bridge, setBridge] = useState<BridgeState>({ status: "checking" });
  const [models, setModels] = useState<ModelsResponse | null>(null);
  const [sources, setSources] = useState<Record<CouncilAgentId, SourceId> | null>(null);
  const [touched, setTouched] = useState<Set<CouncilAgentId>>(new Set());
  const [manual, setManual] = useState<Manual>(null);
  const [history, setHistory] = useState<CouncilSession[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [bridgeHelp, setBridgeHelp] = useState(false);
  const [hub, setHub] = useState<HubTab | null>(null);
  const [toast, setToast] = useState<{ msg: string; tone: "ok" | "warn" } | null>(null);
  const [runError, setRunError] = useState<string | null>(null);

  const entriesRef = useRef<CouncilEntry[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const stopRef = useRef(false);
  const feedEnd = useRef<HTMLDivElement>(null);

  const commit = useCallback((list: CouncilEntry[]) => {
    entriesRef.current = list;
    setEntries(list);
  }, []);

  const patch = useCallback(
    (id: string, p: Partial<CouncilEntry>) => commit(entriesRef.current.map((e) => (e.id === id ? { ...e, ...p } : e))),
    [commit],
  );

  /* ---------- connections ---------- */

  const refreshBridge = useCallback(async (force = false) => {
    if (force) setBridge({ status: "checking" });
    setBridge(await probeBridge(force));
  }, []);

  const loadModels = useCallback(async () => {
    try {
      const res = await authFetch("/api/os/models", { cache: "no-store" });
      if (res.ok) setModels((await res.json()) as ModelsResponse);
    } catch {
      /* cloud stays empty; bridge and manual still work */
    }
  }, []);

  useEffect(() => {
    const first = window.setTimeout(() => {
      setHistory(loadHistory());
      void refreshBridge();
      void loadModels();
    }, 0);
    const poll = window.setInterval(() => void refreshBridge(), 12_000);
    const onFocus = () => void refreshBridge();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(poll);
      window.removeEventListener("focus", onFocus);
    };
  }, [refreshBridge, loadModels]);

  // Untouched agents follow the best available source; a choice that stops working falls back.
  useEffect(() => {
    if (bridge.status === "checking") return;
    const id = window.setTimeout(() => {
      const auto = defaultSources(bridge, models);
      setSources((cur) => {
        const next = { ...auto };
        if (cur) for (const a of COUNCIL_AGENTS) if (touched.has(a.id) && sourceUsable(cur[a.id], bridge, models)) next[a.id] = cur[a.id];
        return cur && COUNCIL_AGENTS.every((a) => cur[a.id] === next[a.id]) ? cur : next;
      });
    }, 0);
    return () => window.clearTimeout(id);
  }, [bridge, models, touched]);

  useEffect(() => {
    if (running) feedEnd.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [entries.length, running]);

  /* ---------- running a round ---------- */

  async function runTurn(entry: CouncilEntry, agent: CouncilAgentId, r: number, roundNote: string | null, done: CouncilEntry[]): Promise<string> {
    const src = parseSource(entry.model);
    if (!src) throw new CouncilError("no_source", "לא נבחר מודל לסוכן הזה.");
    const turn = buildCouncilTurn({ agent, deliverable, task, entries: done, round: r, note: roundNote });
    let last = 0;
    const onText = (full: string) => {
      const now = Date.now();
      if (now - last < 70) return;
      last = now;
      patch(entry.id, { text: full });
    };

    if (src.kind === "manual") {
      return new Promise<string>((resolve, reject) => {
        setManual({ entryId: entry.id, pkg: manualPackage(turn), target: src.target, resolve, reject });
      });
    }
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    if (src.kind === "bridge") {
      return streamBridgeTurn({ provider: src.provider, model: src.model, system: turn.system, user: turn.user, signal: ctrl.signal, onText });
    }
    const res = await streamCloudTurn({ model: src.model, agent, deliverable, task, round: r, note: roundNote, entries: done, signal: ctrl.signal, onText });
    if (res.level) patch(entry.id, { modelLabel: res.level });
    return res.text;
  }

  async function runRound(r: number, roundNote: string | null) {
    if (!sources) return;
    stopRef.current = false;
    setRunning(true);
    setRunError(null);
    setRound(r);
    const order = roundOrder(r);
    let ok = true;
    for (let i = 0; i < order.length; i++) {
      if (stopRef.current) {
        ok = false;
        break;
      }
      const agent = order[i];
      const src = sources[agent];
      const entry: CouncilEntry = {
        id: newId(),
        agent,
        model: src,
        modelLabel: sourceLabel(src, bridge, models),
        text: "",
        round: r,
        replyTo: replyTarget(agent, r),
        status: src.startsWith("manual:") ? "manual" : "streaming",
      };
      const done = entriesRef.current.filter((e) => e.status === "done");
      commit([...entriesRef.current, entry]);
      setPhase({ agent, step: i + 1, total: order.length, round: r });
      try {
        const text = await runTurn(entry, agent, r, roundNote, done);
        patch(entry.id, { text, status: "done" });
      } catch (e) {
        const stopped = stopRef.current || (e as Error).name === "AbortError";
        patch(entry.id, { status: stopped ? "stopped" : "error", error: stopped ? undefined : (e as Error).message });
        if (!stopped) setRunError(`${agentById(agent).name}: ${(e as Error).message}`);
        ok = false;
        break;
      } finally {
        abortRef.current = null;
        setManual(null);
      }
    }
    setPhase(null);
    setRunning(false);
    const id = sessionId ?? newId();
    setSessionId(id);
    setHistory(saveSession({ id, task, deliverable, entries: entriesRef.current.filter((e) => e.text.trim()), round: r, at: Date.now() }));
    if (ok) {
      setNote("");
      setToast({ msg: r === 1 ? "הבמאי סיים. התוצר מוכן." : `סבב ${r} הסתיים. התוצר עודכן.`, tone: "ok" });
    }
  }

  function start() {
    if (task.trim().length < 3 || !sources || running) return;
    commit([]);
    setSessionId(null);
    void runRound(1, null);
  }

  function another() {
    if (running || !entries.some((e) => e.agent === "director" && e.status === "done")) return;
    void runRound(round + 1, note.trim() || null);
  }

  function stop() {
    stopRef.current = true;
    abortRef.current?.abort();
    manual?.reject(Object.assign(new Error("stopped"), { name: "AbortError" }));
  }

  function openSession(s: CouncilSession) {
    if (running) return;
    setTask(s.task);
    setDeliverable(s.deliverable);
    commit(s.entries.map((e) => (e.status === "streaming" || e.status === "manual" ? { ...e, status: "stopped" } : e)));
    setRound(s.round);
    setSessionId(s.id);
    setRunError(null);
    window.setTimeout(() => document.getElementById("council-room")?.scrollIntoView({ behavior: "smooth", block: "start" }), 30);
  }

  function pick(agent: CouncilAgentId, id: SourceId) {
    setSources((cur) => (cur ? { ...cur, [agent]: id } : cur));
    setTouched((t) => new Set(t).add(agent));
  }

  const directorDone = entries.some((e) => e.agent === "director" && e.status === "done");
  const cloud = cloudOptions(models);
  const cloudKeys = models ? Object.values(models.providers).filter((p) => p.connected).length : 0;
  const canStart = task.trim().length >= 3 && Boolean(sources) && !running;
  const progress = phase ? Math.round(((phase.step - 0.5) / phase.total) * 100) : directorDone ? 100 : 0;

  return (
    <OsShell active="council">
      <div className="min-w-0">
        <OsHero
          eyebrow="חדר המלחמה · AI Council"
          title="ארבעה מודלים. דיון אחד. תוצר שעובד."
          sub="האדריכל בונה, המבקר תוקף, הקריאייטיב מחדד והבמאי מאחד. רץ על המנויים שכבר יש לך (Claude, ChatGPT, Gemini), על מפתח ענן, או ידנית בהעתק-הדבק."
        />

        <BridgeBar
          bridge={bridge}
          cloudCount={cloud.length}
          cloudKeys={cloudKeys}
          onRefresh={() => void refreshBridge(true)}
          onHelp={() => setBridgeHelp(true)}
          onCloud={() => setHub("openrouter")}
        />

        {/* Task */}
        <section className="os-panel relative mb-5 overflow-clip rounded-[28px] p-4 sm:p-6" aria-label="המשימה">
          <div className="pointer-events-none absolute -top-20 left-10 h-48 w-80 rounded-full bg-[#ff7a45]/12 blur-[80px]" aria-hidden />
          <div className="relative grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
            <div className="min-w-0">
              <label htmlFor="council-task" className="mb-2 block text-[13px] font-extrabold text-white [font-family:var(--font-heebo),sans-serif]">
                מה הצוות בונה?
              </label>
              <textarea
                id="council-task"
                rows={4}
                maxLength={4000}
                value={task}
                disabled={running}
                onChange={(e) => setTask(e.target.value)}
                placeholder={`לדוגמה: ${DELIVERABLES.find((d) => d.id === deliverable)?.example}`}
                className="w-full resize-none rounded-2xl border border-[#ff7a45]/20 bg-black/55 px-4 py-3.5 text-[16px] leading-relaxed text-white outline-none transition placeholder:text-white/25 focus:border-[#ff7a45]/50 focus:shadow-[0_0_0_3px_rgba(255,122,69,0.12)] disabled:opacity-60 [font-family:var(--font-heebo),sans-serif] sm:text-[15px]"
              />
              <button
                type="button"
                disabled={running}
                onClick={() => setTask(DELIVERABLES.find((d) => d.id === deliverable)?.example ?? "")}
                className="mt-1.5 text-[12px] font-semibold text-[#ff9a6c]/80 transition hover:text-[#ffb08a] disabled:opacity-40 [font-family:var(--font-heebo),sans-serif]"
              >
                למלא דוגמה
              </button>
            </div>

            <div className="min-w-0">
              <p className="mb-2 text-[13px] font-extrabold text-white [font-family:var(--font-heebo),sans-serif]">סוג התוצר</p>
              <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="סוג התוצר">
                {DELIVERABLES.map((d) => {
                  const Icon = DELIVERABLE_ICON[d.id];
                  const on = deliverable === d.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      disabled={running}
                      onClick={() => setDeliverable(d.id)}
                      className={`flex min-h-[78px] flex-col items-start justify-between rounded-2xl border p-3 text-right transition disabled:opacity-60 [font-family:var(--font-heebo),sans-serif] ${
                        on
                          ? "border-[#ff7a45]/60 bg-gradient-to-b from-[#ff7a45]/[0.16] to-[#ff7a45]/[0.04] shadow-[0_14px_34px_-18px_rgba(255,122,69,0.9)]"
                          : "border-white/[0.08] bg-black/25 hover:border-[#ff7a45]/35"
                      }`}
                    >
                      <Icon className={`size-[18px] ${on ? "text-[#ffb08a]" : "text-white/45"}`} aria-hidden />
                      <span>
                        <span className={`block text-[13px] font-extrabold ${on ? "text-white" : "text-white/80"}`}>{d.label}</span>
                        <span className="block text-[11px] text-white/40">{d.hint}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Team */}
          <div className="relative mt-6">
            <p className="mb-2.5 text-[13px] font-extrabold text-white [font-family:var(--font-heebo),sans-serif]">הצוות</p>
            <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
              {COUNCIL_AGENTS.map((a, i) => {
                const tone = TONE[a.id];
                const speaking = phase?.agent === a.id;
                return (
                  <div
                    key={a.id}
                    className={`rounded-2xl border p-3.5 transition duration-300 [font-family:var(--font-heebo),sans-serif] ${
                      speaking ? `${tone.ring} bg-white/[0.04] shadow-[0_14px_40px_-22px_rgba(255,122,69,0.9)]` : "border-white/[0.08] bg-black/25"
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <span className={`flex size-9 shrink-0 items-center justify-center rounded-full border ${tone.ring} bg-black/40 text-[14px] font-extrabold ${tone.text}`}>
                        {tone.initial}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1.5 text-[14px] font-extrabold text-white">
                          {a.name}
                          {speaking && <span className={`size-1.5 animate-pulse rounded-full ${tone.dot}`} aria-label="מדבר עכשיו" />}
                        </p>
                        <p className="text-[11.5px] leading-snug text-white/45">{a.role}</p>
                      </div>
                      <span className="font-mono text-[10px] text-white/25" dir="ltr">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                    </div>
                    <SourceSelect
                      value={sources?.[a.id] ?? ""}
                      disabled={running || !sources}
                      bridge={bridge}
                      models={models}
                      onChange={(id) => pick(a.id, id)}
                      label={`מודל עבור ${a.name}`}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <div className="relative mt-5 flex flex-wrap items-center gap-2">
            {!running ? (
              <button
                type="button"
                disabled={!canStart}
                onClick={start}
                className="inline-flex min-h-[50px] flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] px-6 text-[15px] font-extrabold text-[#1a0e08] shadow-[0_14px_34px_-14px_rgba(255,122,69,0.95)] transition hover:brightness-110 disabled:opacity-40 sm:flex-none [font-family:var(--font-heebo),sans-serif]"
              >
                <Swords className="size-4" />
                {entries.length ? "ישיבת צוות חדשה" : "התחל ישיבת צוות"}
              </button>
            ) : (
              <button
                type="button"
                onClick={stop}
                className="inline-flex min-h-[50px] flex-1 items-center justify-center gap-2 rounded-xl border border-white/[0.16] bg-white/[0.04] px-6 text-[15px] font-extrabold text-white transition hover:border-[#ff7a45]/45 sm:flex-none [font-family:var(--font-heebo),sans-serif]"
              >
                <Square className="size-4 fill-current" />
                עצור
              </button>
            )}
            {history.length > 0 && <HistoryMenu history={history} disabled={running} onOpen={openSession} onDelete={(id) => setHistory(deleteSession(id))} />}
          </div>
        </section>

        {/* Room */}
        {(entries.length > 0 || running) && (
          <div id="council-room" className="scroll-mt-32">
            <div className="mb-4 flex flex-wrap items-center gap-3 [font-family:var(--font-heebo),sans-serif]" aria-live="polite">
              <div className="h-1.5 min-w-[160px] flex-1 overflow-hidden rounded-full bg-white/[0.07]">
                <div className="h-full rounded-full bg-gradient-to-l from-[#ff7a45] to-[#ffb35c] transition-[width] duration-700" style={{ width: `${progress}%` }} />
              </div>
              <p className="text-[12.5px] font-semibold text-white/65">
                {phase
                  ? `סבב ${phase.round} · שלב ${phase.step}/${phase.total} · ${agentById(phase.agent).name} ${manual ? "מחכה לתשובה שלך" : "מדבר עכשיו"}`
                  : directorDone
                    ? `סבב ${round} הושלם`
                    : "הישיבה נעצרה"}
              </p>
            </div>

            {runError && (
              <p className="mb-4 rounded-xl border border-[#ffb35c]/30 bg-[#ff7a45]/[0.07] px-4 py-3 text-[13px] text-white/80 [font-family:var(--font-heebo),sans-serif]">
                {runError} אפשר להחליף לסוכן מודל אחר ולהתחיל שוב.
              </p>
            )}

            <div className="grid items-start gap-5 2xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
              {/* Feed */}
              <section className="os-panel min-w-0 rounded-[28px] p-3 sm:p-4" aria-label="הדיון">
                <ol className="space-y-3">
                  {entries.map((e) => (
                    <FeedItem
                      key={e.id}
                      entry={e}
                      manual={manual?.entryId === e.id ? manual : null}
                      onManualAnswer={(text) => manual?.resolve(text)}
                    />
                  ))}
                </ol>
                <div ref={feedEnd} />

                {directorDone && !running && (
                  <div className="mt-4 rounded-2xl border border-[#ff7a45]/25 bg-[#ff7a45]/[0.05] p-3.5 [font-family:var(--font-heebo),sans-serif]">
                    <p className="text-[13.5px] font-extrabold text-white">סבב ביקורת נוסף</p>
                    <p className="mt-0.5 text-[12px] text-white/50">המבקר, הקריאייטיב והבמאי עוברים שוב על התוצר הסופי. אפשר לכוון אותם:</p>
                    <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
                      <input
                        value={note}
                        maxLength={2000}
                        onChange={(ev) => setNote(ev.target.value)}
                        onKeyDown={(ev) => ev.key === "Enter" && another()}
                        placeholder="לדוגמה: יותר יוקרתי, להוסיף מחירון, לקצר את הסרטון ל-15 שניות"
                        className="min-h-[46px] min-w-0 flex-1 rounded-xl border border-[#ff7a45]/20 bg-black/55 px-3.5 text-[15px] text-white outline-none placeholder:text-white/25 focus:border-[#ff7a45]/50"
                      />
                      <button
                        type="button"
                        onClick={another}
                        className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] px-5 text-[14px] font-extrabold text-[#1a0e08] transition hover:brightness-110"
                      >
                        <RotateCcw className="size-4" />
                        סבב נוסף
                      </button>
                    </div>
                  </div>
                )}
              </section>

              <DeliverablePanel deliverable={deliverable} entries={entries} bridge={bridge} working={running} onToast={(msg, tone = "ok") => setToast({ msg, tone })} />
            </div>
          </div>
        )}
      </div>

      {bridgeHelp && <BridgeModal bridge={bridge} onClose={() => setBridgeHelp(false)} onRefresh={() => void refreshBridge(true)} />}
      {hub && (
        <ProviderHub
          data={models}
          tab={hub}
          onClose={() => setHub(null)}
          onChanged={() => void loadModels()}
          onPick={(id) => {
            const t = id.startsWith("sub:") ? id.slice(4) : null;
            if (t) for (const a of COUNCIL_AGENTS) pick(a.id, `manual:${t}`);
          }}
        />
      )}
      <OsToast message={toast?.msg ?? null} tone={toast?.tone} onDone={() => setToast(null)} />
    </OsShell>
  );
}

function SourceSelect({
  value,
  disabled,
  bridge,
  models,
  onChange,
  label,
}: {
  value: SourceId;
  disabled: boolean;
  bridge: BridgeState;
  models: ModelsResponse | null;
  onChange: (id: SourceId) => void;
  label: string;
}) {
  const cloud = cloudOptions(models);
  const known = useMemo(() => {
    const ids = new Set<string>(MANUAL_TARGETS.map((t) => `manual:${t.id}`));
    if (bridge.status === "online") for (const m of bridge.models) ids.add(`bridge:${m.provider}:${m.model}`);
    for (const o of cloud) ids.add(`cloud:${o.id}`);
    return ids;
  }, [bridge, cloud]);
  return (
    <select
      aria-label={label}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      className="mt-3 h-10 w-full min-w-0 cursor-pointer truncate rounded-xl border border-white/[0.1] bg-black/50 px-2.5 text-[12.5px] font-semibold text-white/85 outline-none transition [color-scheme:dark] hover:border-[#ff7a45]/35 focus:border-[#ff7a45]/50 disabled:cursor-default disabled:opacity-60"
    >
      {!value && <option value="">טוען מודלים…</option>}
      {value && !known.has(value) && <option value={value}>{sourceLabel(value, bridge, models)}</option>}
      <optgroup label={bridge.status === "online" ? "המנויים שלי (Bridge)" : "המנויים שלי · ה-Bridge לא מחובר"}>
        {bridge.status === "online" ? (
          bridge.models.map((m) => (
            <option key={`${m.provider}:${m.model}`} value={`bridge:${m.provider}:${m.model}`}>
              {m.label}
            </option>
          ))
        ) : (
          <option disabled value="__bridge_off">הפעילו את ה-Bridge כדי לבחור מנוי</option>
        )}
      </optgroup>
      {cloud.length > 0 && (
        <optgroup label="ענן">
          {cloud.map((o) => (
            <option key={o.id} value={`cloud:${o.id}`}>
              {o.id === "auto" ? "אוטומטי (ענן)" : o.label}
            </option>
          ))}
        </optgroup>
      )}
      <optgroup label="ידני (העתק-הדבק)">
        {MANUAL_TARGETS.map((t) => (
          <option key={t.id} value={`manual:${t.id}`}>
            ידני · {t.label}
          </option>
        ))}
      </optgroup>
    </select>
  );
}

function FeedItem({ entry, manual, onManualAnswer }: { entry: CouncilEntry; manual: Manual; onManualAnswer: (text: string) => void }) {
  const a = agentById(entry.agent);
  const tone = TONE[entry.agent];
  const live = entry.status === "streaming";
  return (
    <li className={`os-fade rounded-2xl border bg-black/25 p-3.5 sm:p-4 ${live ? tone.ring : "border-white/[0.07]"}`}>
      <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1 [font-family:var(--font-heebo),sans-serif]">
        <span className={`flex size-7 shrink-0 items-center justify-center rounded-full border ${tone.ring} bg-black/40 text-[12px] font-extrabold ${tone.text}`}>{tone.initial}</span>
        <span className="text-[13.5px] font-extrabold text-white">{a.name}</span>
        {entry.replyTo && (
          <span className="inline-flex items-center gap-1 text-[11.5px] text-white/40">
            <CornerDownLeft className="size-3" aria-hidden />
            מגיב ל{agentById(entry.replyTo).name}
          </span>
        )}
        <span className="ms-auto max-w-[45%] truncate text-[11px] text-white/35">
          סבב {entry.round} · {entry.modelLabel}
        </span>
      </div>

      {entry.status === "manual" && manual ? (
        <HandoffCard pkg={manual.pkg} target={manual.target} disabled={false} onAnswer={onManualAnswer} />
      ) : entry.text ? (
        <RichText text={entry.text} collapseCode />
      ) : live ? (
        <p className="flex items-center gap-2 text-[13px] text-white/45 [font-family:var(--font-heebo),sans-serif]">
          <span className={`size-1.5 animate-pulse rounded-full ${tone.dot}`} />
          חושב…
        </p>
      ) : null}

      {live && entry.text && <span className={`mt-1 inline-block h-3.5 w-1.5 animate-pulse rounded-sm ${tone.dot}`} aria-hidden />}
      {entry.status === "error" && <p className="mt-2 text-[12.5px] text-[#ffb08a] [font-family:var(--font-heebo),sans-serif]">{entry.error}</p>}
      {entry.status === "stopped" && <p className="mt-2 text-[12px] text-white/40 [font-family:var(--font-heebo),sans-serif]">נעצר.</p>}
    </li>
  );
}

function HistoryMenu({
  history,
  disabled,
  onOpen,
  onDelete,
}: {
  history: CouncilSession[];
  disabled: boolean;
  onOpen: (s: CouncilSession) => void;
  onDelete: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="inline-flex min-h-[50px] items-center gap-2 rounded-xl border border-white/[0.12] bg-white/[0.03] px-4 text-[14px] font-semibold text-white/70 transition hover:border-[#ff7a45]/35 hover:text-white disabled:opacity-40 [font-family:var(--font-heebo),sans-serif]"
      >
        <History className="size-4" />
        ישיבות אחרונות ({history.length})
      </button>
      {open && (
        <div className="absolute bottom-[calc(100%+8px)] right-0 z-30 w-[min(92vw,380px)] overflow-hidden rounded-2xl border border-white/[0.1] bg-[#120d0a] shadow-[0_24px_60px_rgba(0,0,0,0.6)] [font-family:var(--font-heebo),sans-serif] sm:bottom-auto sm:top-[calc(100%+8px)]">
          <ul className="max-h-[50svh] overflow-y-auto p-1.5">
            {history.map((s) => {
              const Icon = DELIVERABLE_ICON[s.deliverable];
              return (
                <li key={s.id} className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      onOpen(s);
                      setOpen(false);
                    }}
                    className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl px-3 py-2.5 text-right transition hover:bg-white/[0.05]"
                  >
                    <Icon className="size-4 shrink-0 text-[#ff9a6c]" />
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-bold text-white">{s.task}</span>
                      <span className="block text-[11px] text-white/40">
                        {new Date(s.at).toLocaleString("he-IL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} · {s.round} סבבים
                      </span>
                    </span>
                    <ArrowLeft className="ms-auto size-3.5 shrink-0 text-white/30" />
                  </button>
                  <button type="button" onClick={() => onDelete(s.id)} className="rounded-lg p-2 text-white/30 transition hover:text-[#ffb08a]" aria-label="מחיקה מההיסטוריה">
                    <Trash2 className="size-3.5" />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
