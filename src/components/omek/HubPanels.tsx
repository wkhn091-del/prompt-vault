"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Bell, CalendarPlus, Check, Cpu, KeyRound, Link2, Loader2, Plug, RefreshCw, Trash2, X } from "lucide-react";
import type { ModelOption, ModelsResponse } from "@/lib/omek/ai/model-options";
import { cloudOptions, type BridgeState } from "@/lib/omek/council-client";
import { calendarLink, hubFetch, localToIso } from "@/lib/omek/hub/client";
import { CONNECTOR_PRESETS, type HubConnector, type HubReminder } from "@/lib/omek/hub/types";

const font = "[font-family:var(--font-heebo),sans-serif]";

export type HubSetup = {
  instructions: string;
  skills: string[];
  team: string[];
  workspace: string;
  computer: boolean;
};

export function SetupPanel({
  setup,
  engines,
  bridgeOnline,
  onSave,
  onClose,
  onToast,
}: {
  setup: HubSetup;
  engines: { id: string; label: string }[];
  bridgeOnline: boolean;
  onSave: (next: HubSetup) => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}) {
  const [draft, setDraft] = useState(setup);
  const [skills, setSkills] = useState<{ slug: string; title: string; summary: string; mine: boolean }[] | null>(null);
  useEffect(() => {
    hubFetch<{ skills: { slug: string; title: string; summary: string; mine: boolean }[] }>("/api/os/hub/skills")
      .then((r) => setSkills(r.skills))
      .catch((e: Error) => {
        setSkills([]);
        onToast(e.message);
      });
  }, [onToast]);

  const toggleSkill = (slug: string) =>
    setDraft((d) => ({ ...d, skills: d.skills.includes(slug) ? d.skills.filter((s) => s !== slug) : [...d.skills, slug].slice(0, 6) }));
  const toggleTeam = (id: string) =>
    setDraft((d) => ({ ...d, team: d.team.includes(id) ? d.team.filter((s) => s !== id) : [...d.team, id].slice(0, 3) }));

  return (
    <Sheet title="הוראות, סקילים וצוות" onClose={onClose} wide>
      <label className="grid gap-1.5 text-[12px] font-semibold text-[#ff9a6c]">
        הוראות קבועות
        <textarea
          value={draft.instructions}
          onChange={(e) => setDraft({ ...draft, instructions: e.target.value.slice(0, 4000) })}
          rows={4}
          placeholder="למשל: תמיד תשאל לפני שאתה משנה משהו. תענה בעברית קצרה."
          className="rounded-2xl border border-white/10 bg-black/40 px-3 py-2.5 text-[14px] font-normal text-white outline-none focus:border-[#ff7a45]/60"
        />
      </label>

      <p className="mb-2 mt-5 text-[12px] font-semibold text-[#ff9a6c]">סקילים לשיחה הזו · עד 6</p>
      {skills === null ? (
        <p className="text-[13px] text-white/45">טוען סקילים…</p>
      ) : skills.length === 0 ? (
        <p className="text-[13px] text-white/45">אין עדיין סקילים זמינים. אפשר לבנות בבונה הסקילים.</p>
      ) : (
        <div className="grid max-h-48 gap-1.5 overflow-y-auto">
          {skills.map((s) => (
            <button
              key={s.slug}
              type="button"
              onClick={() => toggleSkill(s.slug)}
              className={`rounded-xl border px-3 py-2 text-right ${draft.skills.includes(s.slug) ? "border-[#ff7a45]/60 bg-[#ff7a45]/10" : "border-white/[0.07] bg-white/[0.02]"}`}
            >
              <span className="block text-[13.5px] font-semibold text-white">{s.title}</span>
              <span className="block truncate text-[12px] text-white/45">{s.mine ? "שלי · " : ""}{s.summary}</span>
            </button>
          ))}
        </div>
      )}

      <p className="mb-1 mt-5 text-[12px] font-semibold text-[#ff9a6c]">צוות על פרויקט · עד 3 מנועים, בנוסף למנוע הראשי</p>
      <p className="mb-2 text-[12px] leading-relaxed text-white/40">כל מנוע עונה בתורו, ואז המנוע הראשי מחבר תוכנית אחת. גם בצוות, כל פעולה מחכה לאישור.</p>
      <div className="grid max-h-40 gap-1.5 overflow-y-auto">
        {engines.map((e) => (
          <button
            key={e.id}
            type="button"
            onClick={() => toggleTeam(e.id)}
            className={`rounded-xl border px-3 py-2 text-right text-[13px] ${draft.team.includes(e.id) ? "border-[#ff7a45]/60 bg-[#ff7a45]/10 text-white" : "border-white/[0.07] text-white/70"}`}
          >
            {e.label}
          </button>
        ))}
      </div>

      <div className="mt-5 rounded-2xl border border-white/[0.08] p-4">
        <label className="flex items-center gap-2 text-[14px] font-semibold text-white">
          <input type="checkbox" checked={draft.computer} onChange={(e) => setDraft({ ...draft, computer: e.target.checked })} />
          גישה למחשב דרך המנוי
        </label>
        <p className="mt-1.5 text-[12.5px] leading-relaxed text-white/50">
          עובד רק כשה-Bridge פתוח, ורק עם Claude Code או Codex. לפני כל עבודה תופיע בקשת אישור. התיקייה חייבת להיות בתוך תיקיית המשתמש.
          {bridgeOnline ? "" : " ה-Bridge כבוי עכשיו."} Cursor ו-Grok Bot מותקנים כאפליקציה, בלי כלי שורת פקודה שאפשר להפעיל מכאן.
        </p>
        <input
          dir="ltr"
          value={draft.workspace}
          onChange={(e) => setDraft({ ...draft, workspace: e.target.value })}
          placeholder="C:\Users\user\project"
          className="mt-3 w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2.5 text-[13px] text-white outline-none focus:border-[#ff7a45]/60"
        />
      </div>

      <button
        type="button"
        onClick={() => {
          onSave(draft);
          onClose();
        }}
        className="mt-5 w-full rounded-xl bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] py-2.5 text-[14px] font-bold text-[#1a0e08]"
      >
        שמירה
      </button>
    </Sheet>
  );
}

export function Sheet({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return createPortal(
    <div className="fixed inset-0 z-[130] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4" onMouseDown={onClose}>
      <div
        dir="rtl"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
        className={`flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-white/10 bg-[#121010] shadow-2xl sm:rounded-3xl ${wide ? "sm:max-w-2xl" : "sm:max-w-lg"} ${font}`}
      >
        <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
          <h2 className="text-[16px] font-bold text-white">{title}</h2>
          <button type="button" onClick={onClose} aria-label="סגירה" className="grid size-9 place-items-center rounded-full text-white/55 hover:bg-white/10 hover:text-white">
            <X className="size-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

/* ---------- engine ---------- */

export function engineLabel(id: string, bridge: BridgeState, models: ModelsResponse | null): string {
  if (id.startsWith("bridge:")) {
    const [, provider, ...rest] = id.split(":");
    const model = rest.join(":");
    const m = bridge.status === "online" ? bridge.models.find((x) => x.provider === provider && x.model === model) : null;
    return m?.label ?? `${provider} (מנוי)`;
  }
  if (id === "auto") return "אוטומטי";
  return models?.options.find((o) => o.id === id)?.label ?? id;
}

export function hubCloudOptions(models: ModelsResponse | null): ModelOption[] {
  return cloudOptions(models).filter((o) => o.group !== "local");
}

export function EnginePicker({
  value,
  bridge,
  models,
  onPick,
  onClose,
  onConnectKeys,
  onRefreshBridge,
}: {
  value: string;
  bridge: BridgeState;
  models: ModelsResponse | null;
  onPick: (id: string) => void;
  onClose: () => void;
  onConnectKeys: () => void;
  onRefreshBridge: () => void;
}) {
  const cloud = hubCloudOptions(models);
  const row = (id: string, label: string, note: string) => (
    <button
      key={id}
      type="button"
      onClick={() => {
        onPick(id);
        onClose();
      }}
      className={`flex w-full items-center gap-3 rounded-2xl border px-3.5 py-3 text-right transition ${
        value === id ? "border-[#ff7a45]/60 bg-[#ff7a45]/10" : "border-white/[0.07] bg-white/[0.02] hover:bg-white/[0.05]"
      }`}
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-semibold text-white">{label}</span>
        {note && <span className="mt-0.5 block truncate text-[12px] text-white/45">{note}</span>}
      </span>
      {value === id && <Check className="size-4 shrink-0 text-[#ff9a6c]" />}
    </button>
  );
  return (
    <Sheet title="בחירת מוח" onClose={onClose}>
      <p className="mb-2 text-[12px] font-semibold text-[#ff9a6c]">המנויים שלך (אותו מוח כמו באפליקציה)</p>
      {bridge.status === "online" && bridge.models.length ? (
        <div className="grid gap-2">{bridge.models.map((m) => row(`bridge:${m.provider}:${m.model}`, m.label, m.subscription ? `מנוי ${m.subscription} · דרך ה-Bridge במחשב שלך` : "דרך ה-Bridge"))}</div>
      ) : (
        <div className="rounded-2xl border border-dashed border-white/15 p-4 text-[13px] leading-relaxed text-white/65">
          <p className="flex items-center gap-2 font-semibold text-white">
            <Cpu className="size-4 text-[#ff9a6c]" />
            {bridge.status === "checking" ? "בודק את ה-Bridge…" : "ה-Bridge לא פעיל במחשב הזה"}
          </p>
          <p className="mt-1.5">
            כדי לעבוד עם המנוי של Claude Code, ChatGPT (Codex) או Gemini בדיוק כמו באפליקציה שלהם, הריצו פעם אחת במחשב:{" "}
            <code dir="ltr" className="rounded bg-black/40 px-1.5 py-0.5 text-[12px] text-[#ffb35c]">
              npm run bridge
            </code>
          </p>
          <button type="button" onClick={onRefreshBridge} className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-white/15">
            <RefreshCw className="size-3.5" /> בדיקה שוב
          </button>
        </div>
      )}
      <p className="mt-3 text-[12px] leading-relaxed text-white/40">
        Claude Code מתחבר דרך ה-Bridge אם הוא מותקן ומחובר. ChatGPT ו-Gemini מתחברים כך רק אם Codex או Gemini CLI מותקנים. Grok נכנס דרך מפתח xAI. Cursor במחשב הזה הוא עורך, בלי סוכן שאפשר להפעיל מכאן.
      </p>

      <div className="mb-2 mt-5 flex items-center justify-between">
        <p className="text-[12px] font-semibold text-[#ff9a6c]">מפתחות API</p>
        <button type="button" onClick={onConnectKeys} className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] px-3 py-1.5 text-[12px] font-semibold text-white/80 hover:bg-white/10">
          <KeyRound className="size-3.5" /> חיבור מפתח
        </button>
      </div>
      <div className="grid gap-2">
        {cloud.length ? cloud.slice(0, 40).map((o) => row(o.id, o.id === "auto" ? "אוטומטי" : o.label, o.id === "auto" ? (models?.autoNote ?? "") : o.note)) : row("auto", "אוטומטי", "המנוע הזמין הכי טוב")}
      </div>
    </Sheet>
  );
}

/* ---------- connectors ---------- */

const STATUS: Record<HubConnector["status"], { label: string; cls: string }> = {
  connected: { label: "מחובר", cls: "bg-emerald-400/15 text-emerald-300" },
  pending: { label: "ממתין להתחברות", cls: "bg-amber-400/15 text-amber-300" },
  error: { label: "צריך להתחבר שוב", cls: "bg-rose-400/15 text-rose-300" },
};

export function ConnectorsPanel({ onClose, onToast }: { onClose: () => void; onToast: (msg: string) => void }) {
  const [list, setList] = useState<HubConnector[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [custom, setCustom] = useState({ name: "", url: "", auth: "oauth" as "oauth" | "header" | "none", headerName: "Authorization", headerValue: "" });
  const [showCustom, setShowCustom] = useState(false);

  const load = () =>
    hubFetch<{ connectors: HubConnector[] }>("/api/os/hub/connectors")
      .then((r) => setList(r.connectors))
      .catch((e: Error) => {
        setList([]);
        onToast(e.message);
      });
  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const after = (r: { connector?: HubConnector; authUrl?: string; error?: string }) => {
    if (r.authUrl) {
      window.location.assign(r.authUrl);
      return;
    }
    if (r.error) onToast(r.error);
    else if (r.connector?.status === "connected") onToast(`${r.connector.name} מחובר · ${r.connector.tools.length} כלים`);
    void load();
  };

  const connect = async (key: string, body: Record<string, unknown>) => {
    setBusy(key);
    try {
      after(await hubFetch("/api/os/hub/connectors", { method: "POST", body: JSON.stringify(body) }));
    } catch (e) {
      onToast((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const patch = async (id: string, body: Record<string, unknown>) => {
    setBusy(id);
    try {
      after(await hubFetch("/api/os/hub/connectors", { method: "PATCH", body: JSON.stringify({ id, ...body }) }));
    } catch (e) {
      onToast((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const remove = async (c: HubConnector) => {
    if (!window.confirm(`לנתק את ${c.name}?`)) return;
    setBusy(c.id);
    await hubFetch(`/api/os/hub/connectors?id=${c.id}`, { method: "DELETE" }).catch(() => undefined);
    setBusy(null);
    void load();
  };

  const byUrl = new Map((list ?? []).map((c) => [c.url, c]));
  const others = (list ?? []).filter((c) => !CONNECTOR_PRESETS.some((p) => p.url === c.url));

  return (
    <Sheet title="חיבורים (MCP)" onClose={onClose} wide>
      <p className="text-[13px] leading-relaxed text-white/60">
        כל שירות שיש לו שרת MCP מתחבר כאן בלחיצה. אחרי החיבור הצ׳אט יכול להשתמש בכלים שלו: ליצור תמונות ווידאו ב-Kolbo וב-Higgsfield (על הקרדיטים שלכם שם), לעבוד ב-Notion, ועוד.
      </p>
      {list === null ? (
        <p className="mt-6 flex items-center gap-2 text-[13px] text-white/50">
          <Loader2 className="size-4 animate-spin" /> טוען…
        </p>
      ) : (
        <div className="mt-4 grid gap-2.5">
          {CONNECTOR_PRESETS.map((p) => {
            const c = byUrl.get(p.url);
            return (
              <ConnectorRow
                key={p.id}
                name={p.name}
                blurb={p.blurb}
                c={c}
                busy={busy === p.id || (c ? busy === c.id : false)}
                onConnect={() => (c ? patch(c.id, { reconnect: true }) : connect(p.id, { preset: p.id }))}
                onToggle={c ? () => patch(c.id, { enabled: !c.enabled }) : undefined}
                onRemove={c ? () => remove(c) : undefined}
              />
            );
          })}
          {others.map((c) => (
            <ConnectorRow
              key={c.id}
              name={c.name}
              blurb={c.url}
              c={c}
              busy={busy === c.id}
              onConnect={() => patch(c.id, { reconnect: true })}
              onToggle={() => patch(c.id, { enabled: !c.enabled })}
              onRemove={() => remove(c)}
            />
          ))}
        </div>
      )}

      <div className="mt-5 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4">
        <p className="text-[14px] font-semibold text-white">Google Drive, Gmail, יומן ועוד</p>
        <p className="mt-1 text-[12.5px] leading-relaxed text-white/55">
          מחברים דרך כל ספק MCP (למשל Zapier MCP או Composio): יוצרים שם חיבור ל-Drive, מעתיקים את כתובת ה-MCP ומדביקים כאן בחיבור מותאם.
        </p>
        <button
          type="button"
          onClick={() => {
            setShowCustom(true);
            setCustom((s) => ({ ...s, name: s.name || "Google Drive" }));
          }}
          className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#ff7a45] px-3.5 py-2 text-[12.5px] font-bold text-[#1a0e08]"
        >
          <Link2 className="size-3.5" /> חיבור מותאם (כל MCP)
        </button>
      </div>

      {showCustom && (
        <form
          className="mt-4 grid gap-2.5 rounded-2xl border border-white/[0.08] p-4"
          onSubmit={(e) => {
            e.preventDefault();
            void connect("custom", {
              name: custom.name || undefined,
              url: custom.url.trim(),
              auth: custom.auth,
              ...(custom.auth === "header" ? { headerName: custom.headerName.trim(), headerValue: custom.headerValue.trim() } : {}),
            });
          }}
        >
          <label className="grid gap-1 text-[12px] text-white/60">
            שם
            <input value={custom.name} onChange={(e) => setCustom({ ...custom, name: e.target.value })} maxLength={60} className="rounded-xl border border-white/10 bg-black/40 px-3 py-2.5 text-[14px] text-white outline-none focus:border-[#ff7a45]/60" />
          </label>
          <label className="grid gap-1 text-[12px] text-white/60">
            כתובת שרת MCP (https)
            <input
              dir="ltr"
              required
              type="url"
              placeholder="https://example.com/mcp"
              value={custom.url}
              onChange={(e) => setCustom({ ...custom, url: e.target.value })}
              className="rounded-xl border border-white/10 bg-black/40 px-3 py-2.5 text-[14px] text-white outline-none focus:border-[#ff7a45]/60"
            />
          </label>
          <label className="grid gap-1 text-[12px] text-white/60">
            התחברות
            <select value={custom.auth} onChange={(e) => setCustom({ ...custom, auth: e.target.value as typeof custom.auth })} className="rounded-xl border border-white/10 bg-black/40 px-3 py-2.5 text-[14px] text-white">
              <option value="oauth">OAuth (התחברות בחלון של השירות)</option>
              <option value="header">מפתח API בכותרת</option>
              <option value="none">בלי התחברות (הכתובת כבר כוללת מפתח)</option>
            </select>
          </label>
          {custom.auth === "header" && (
            <div className="grid grid-cols-[1fr_2fr] gap-2">
              <input dir="ltr" value={custom.headerName} onChange={(e) => setCustom({ ...custom, headerName: e.target.value })} className="rounded-xl border border-white/10 bg-black/40 px-3 py-2.5 text-[13px] text-white" />
              <input dir="ltr" type="password" autoComplete="off" placeholder="Bearer …" value={custom.headerValue} onChange={(e) => setCustom({ ...custom, headerValue: e.target.value })} className="rounded-xl border border-white/10 bg-black/40 px-3 py-2.5 text-[13px] text-white" />
            </div>
          )}
          <button disabled={busy === "custom"} className="mt-1 inline-flex items-center justify-center gap-2 rounded-xl bg-white py-2.5 text-[14px] font-bold text-black disabled:opacity-60">
            {busy === "custom" ? <Loader2 className="size-4 animate-spin" /> : <Plug className="size-4" />} חיבור
          </button>
          <p className="text-[11.5px] text-white/40">מפתחות נשמרים מוצפנים בשרת ולא מוצגים שוב.</p>
        </form>
      )}
    </Sheet>
  );
}

function ConnectorRow({
  name,
  blurb,
  c,
  busy,
  onConnect,
  onToggle,
  onRemove,
}: {
  name: string;
  blurb: string;
  c?: HubConnector;
  busy: boolean;
  onConnect: () => void;
  onToggle?: () => void;
  onRemove?: () => void;
}) {
  const st = c ? STATUS[c.status] : null;
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#ff7a45]/25 to-[#ffb35c]/10 text-[15px] font-black text-[#ffb35c]">{name.slice(0, 1)}</span>
      <span className="min-w-[150px] flex-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="truncate text-[14px] font-semibold text-white">{name}</span>
          {st && <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${st.cls}`}>{st.label}</span>}
          {c?.status === "connected" && <span className="text-[11px] text-white/40">{c.tools.length} כלים</span>}
        </span>
        <span className="mt-0.5 block truncate text-[12px] text-white/45" dir="auto">
          {blurb}
        </span>
      </span>
      <span className="ms-auto flex items-center gap-1.5">
        {c && c.status === "connected" && onToggle && (
          <button
            type="button"
            onClick={onToggle}
            disabled={busy}
            className={`rounded-full px-3 py-1.5 text-[12px] font-semibold ${c.enabled ? "bg-emerald-400/15 text-emerald-200" : "bg-white/[0.06] text-white/50"}`}
          >
            {c.enabled ? "פעיל" : "כבוי"}
          </button>
        )}
        {(!c || c.status !== "connected") && (
          <button type="button" onClick={onConnect} disabled={busy} className="inline-flex items-center gap-1.5 rounded-full bg-[#ff7a45] px-3.5 py-1.5 text-[12px] font-bold text-[#1a0e08] disabled:opacity-60">
            {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Plug className="size-3.5" />}
            {c ? "התחברות" : "חיבור"}
          </button>
        )}
        {c?.status === "connected" && (
          <button type="button" onClick={onConnect} disabled={busy} aria-label="רענון" className="grid size-8 place-items-center rounded-full text-white/45 hover:bg-white/10 hover:text-white">
            {busy ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />}
          </button>
        )}
        {onRemove && (
          <button type="button" onClick={onRemove} disabled={busy} aria-label="ניתוק" className="grid size-8 place-items-center rounded-full text-white/45 hover:bg-rose-500/15 hover:text-rose-300">
            <Trash2 className="size-3.5" />
          </button>
        )}
      </span>
    </div>
  );
}

/* ---------- reminders ---------- */

function defaultDue(): string {
  const d = new Date(Date.now() + 60 * 60_000);
  d.setMinutes(0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function RemindersPanel({
  reminders,
  onChanged,
  onClose,
  onToast,
}: {
  reminders: HubReminder[];
  onChanged: () => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}) {
  const [text, setText] = useState("");
  const [due, setDue] = useState(defaultDue);
  const [busy, setBusy] = useState(false);
  const [openedAt] = useState(() => Date.now());
  const [perm, setPerm] = useState<NotificationPermission | "unsupported">(() => (typeof Notification === "undefined" ? "unsupported" : Notification.permission));

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const dueAt = localToIso(due);
    if (!text.trim() || !dueAt) return;
    setBusy(true);
    try {
      await hubFetch("/api/os/hub/reminders", { method: "POST", body: JSON.stringify({ text: text.trim(), dueAt }) });
      setText("");
      onChanged();
      onToast("התזכורת נשמרה");
    } catch (err) {
      onToast((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const act = async (r: HubReminder, kind: "done" | "delete") => {
    await (kind === "done"
      ? hubFetch("/api/os/hub/reminders", { method: "PATCH", body: JSON.stringify({ id: r.id, done: true }) })
      : hubFetch(`/api/os/hub/reminders?id=${r.id}`, { method: "DELETE" })
    ).catch((err: Error) => onToast(err.message));
    onChanged();
  };

  return (
    <Sheet title="תזכורות" onClose={onClose}>
      {perm !== "granted" && perm !== "unsupported" && (
        <button
          type="button"
          onClick={async () => setPerm(await Notification.requestPermission())}
          className="mb-4 flex w-full items-center gap-2 rounded-2xl border border-[#ff7a45]/30 bg-[#ff7a45]/10 px-4 py-3 text-right text-[13px] text-[#ffcfb8]"
        >
          <Bell className="size-4 shrink-0" /> להפעיל התראות כדי לקבל תזכורת גם כשהחלון ברקע
        </button>
      )}
      <form onSubmit={add} className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={500} placeholder="על מה להזכיר?" className="rounded-xl border border-white/10 bg-black/40 px-3 py-2.5 text-[14px] text-white outline-none focus:border-[#ff7a45]/60" />
        <input type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} className="rounded-xl border border-white/10 bg-black/40 px-3 py-2.5 text-[13px] text-white [color-scheme:dark]" />
        <button disabled={busy || !text.trim()} className="rounded-xl bg-[#ff7a45] px-4 py-2.5 text-[13px] font-bold text-[#1a0e08] disabled:opacity-50">
          הוספה
        </button>
      </form>
      <p className="mt-2 text-[12px] text-white/40">אפשר גם פשוט לכתוב בצ׳אט: ״תזכיר לי מחר ב-9 להתקשר לדני״.</p>
      <div className="mt-4 grid gap-2">
        {reminders.length === 0 && <p className="py-6 text-center text-[13px] text-white/40">אין תזכורות פתוחות</p>}
        {reminders.map((r) => {
          const late = new Date(r.dueAt).getTime() < openedAt;
          return (
            <div key={r.id} className="flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-3">
              <button type="button" onClick={() => act(r, "done")} aria-label="בוצע" className="grid size-7 shrink-0 place-items-center rounded-full border border-white/20 text-transparent hover:border-emerald-400 hover:text-emerald-300">
                <Check className="size-3.5" />
              </button>
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] text-white" dir="auto">
                  {r.text}
                </span>
                <span className={`text-[12px] ${late ? "text-rose-300" : "text-white/45"}`}>
                  {new Date(r.dueAt).toLocaleString("he-IL", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                </span>
              </span>
              <a href={calendarLink(r.text, r.dueAt)} target="_blank" rel="noreferrer" aria-label="הוספה ליומן Google" title="הוספה ליומן Google" className="grid size-8 place-items-center rounded-full text-white/45 hover:bg-white/10 hover:text-white">
                <CalendarPlus className="size-4" />
              </a>
              <button type="button" onClick={() => act(r, "delete")} aria-label="מחיקה" className="grid size-8 place-items-center rounded-full text-white/45 hover:bg-rose-500/15 hover:text-rose-300">
                <Trash2 className="size-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </Sheet>
  );
}
