"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Cpu, ExternalLink, Gift, KeyRound, Lock, Sparkles, Trash2, X, Zap } from "lucide-react";
import { authFetch } from "@/lib/auth-fetch";
import type { ModelGroup, ModelOption, ModelsResponse } from "@/lib/omek/ai/model-options";

const GROUPS: { id: ModelGroup; title: string; Icon: typeof Sparkles }[] = [
  { id: "auto", title: "ברירת מחדל", Icon: Sparkles },
  { id: "free", title: "חינמיים", Icon: Gift },
  { id: "premium", title: "פרימיום", Icon: Zap },
];

const OPENROUTER_KEYS_URL = "https://openrouter.ai/settings/keys";

export function ModelPicker({
  data,
  value,
  onChange,
  onKeyChanged,
}: {
  data: ModelsResponse | null;
  value: string;
  onChange: (id: string) => void;
  onKeyChanged: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [keyDialog, setKeyDialog] = useState(false);
  const [pos, setPos] = useState<{ top: number; right: number; width: number } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const current = data?.options.find((o) => o.id === value) ?? data?.options[0];

  useEffect(() => {
    if (!open) return;
    // The chat card clips overflow, so the menu is portaled and pinned under the button.
    const place = () => {
      const r = rootRef.current?.getBoundingClientRect();
      if (!r) return;
      const width = Math.min(330, window.innerWidth - 24);
      const right = Math.min(Math.max(12, window.innerWidth - r.right), window.innerWidth - width - 12);
      setPos({ top: r.bottom + 8, right, width });
    };
    place();
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!rootRef.current?.contains(t) && !menuRef.current?.contains(t)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onScroll = (e: Event) => {
      if (!menuRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open]);

  function pick(o: ModelOption) {
    if (!o.available) {
      setOpen(false);
      setKeyDialog(true);
      return;
    }
    onChange(o.id);
    setOpen(false);
  }

  return (
    <div ref={rootRef} className="relative [font-family:var(--font-heebo),sans-serif]">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-9 max-w-[220px] items-center gap-1.5 rounded-full border border-white/[0.12] bg-white/[0.03] px-3 text-[12px] font-semibold text-white/80 transition hover:border-[#ff7a45]/40 hover:text-white"
        aria-haspopup="listbox"
        aria-expanded={open}
        title="בחירת מודל"
      >
        <Cpu className="size-3.5 shrink-0 text-[#ffb08a]" />
        <span className="truncate">{current?.label ?? "אוטומטי"}</span>
        <ChevronDown className={`size-3.5 shrink-0 text-white/40 transition ${open ? "rotate-180" : ""}`} />
      </button>

      {open && pos && createPortal(
        <div
          ref={menuRef}
          role="listbox"
          dir="rtl"
          style={{ top: pos.top, right: pos.right, width: pos.width }}
          className="fixed z-[110] overflow-hidden rounded-2xl border border-white/[0.1] bg-[#120d0a]/98 shadow-[0_24px_60px_rgba(0,0,0,0.55)] backdrop-blur-xl [font-family:var(--font-heebo),sans-serif]"
        >
          <div className="max-h-[min(460px,65svh)] overflow-y-auto p-1.5">
            {!data && <p className="px-3 py-4 text-[12px] text-white/45">טוען מודלים…</p>}
            {data &&
              GROUPS.map(({ id, title, Icon }) => {
                const items = data.options.filter((o) => o.group === id);
                if (!items.length) return null;
                return (
                  <div key={id} className="py-1">
                    <p className="flex items-center gap-1.5 px-3 pb-1 pt-1.5 text-[10.5px] font-bold uppercase tracking-wide text-white/35">
                      <Icon className="size-3" /> {title}
                    </p>
                    {items.map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        role="option"
                        aria-selected={o.id === value}
                        onClick={() => pick(o)}
                        className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-start transition ${
                          o.id === value ? "bg-[#ff7a45]/[0.12]" : "hover:bg-white/[0.05]"
                        }`}
                      >
                        <span className="min-w-0 flex-1">
                          <span className={`block truncate text-[13px] font-semibold ${o.available ? "text-white/90" : "text-white/45"}`} dir="auto">
                            {o.label}
                          </span>
                          <span className="block truncate text-[11px] text-white/35" dir="auto">{o.note}</span>
                        </span>
                        {o.id === value ? (
                          <Check className="size-4 shrink-0 text-[#ffb08a]" />
                        ) : !o.available ? (
                          <Lock className="size-3.5 shrink-0 text-white/30" />
                        ) : null}
                      </button>
                    ))}
                  </div>
                );
              })}
          </div>
          <div className="border-t border-white/[0.08] p-1.5">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setKeyDialog(true);
              }}
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-[12px] font-semibold text-[#ffb08a] transition hover:bg-[#ff7a45]/[0.08]"
            >
              <KeyRound className="size-3.5" />
              {data?.openrouter.connected ? (
                <>
                  מפתח OpenRouter <span dir="ltr" className="font-mono">••{data.openrouter.last4}</span>
                </>
              ) : (
                "חיבור מפתח OpenRouter (פותח את כל המודלים)"
              )}
            </button>
          </div>
        </div>,
        document.body,
      )}

      {keyDialog && (
        <OpenRouterKeyDialog
          connected={Boolean(data?.openrouter.connected)}
          last4={data?.openrouter.last4 ?? ""}
          onClose={() => setKeyDialog(false)}
          onChanged={onKeyChanged}
        />
      )}
    </div>
  );
}

function OpenRouterKeyDialog({
  connected,
  last4,
  onClose,
  onChanged,
}: {
  connected: boolean;
  last4: string;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function save() {
    if (!key.trim() || busy) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await authFetch("/api/os/providers/openrouter", { method: "POST", body: JSON.stringify({ key }) });
      const body = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok) {
        setMsg({ ok: false, text: body.message || "החיבור נכשל. נסו שוב." });
        return;
      }
      setKey("");
      setMsg({ ok: true, text: "המפתח חובר. כל המודלים פתוחים עכשיו." });
      onChanged();
      window.setTimeout(onClose, 900);
    } catch {
      setMsg({ ok: false, text: "אין חיבור לשרת. נסו שוב." });
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (busy) return;
    setBusy(true);
    try {
      const res = await authFetch("/api/os/providers/openrouter", { method: "DELETE" });
      if (res.ok) {
        onChanged();
        onClose();
      } else {
        setMsg({ ok: false, text: "המחיקה נכשלה. נסו שוב." });
      }
    } finally {
      setBusy(false);
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-[120] flex items-end justify-center bg-black/70 p-3 backdrop-blur-sm sm:items-center" onMouseDown={onClose}>
      <div
        dir="rtl"
        role="dialog"
        aria-modal="true"
        aria-label="חיבור מפתח OpenRouter"
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-3xl border border-white/[0.1] bg-[#120d0a] p-5 shadow-[0_30px_80px_rgba(0,0,0,0.6)] [font-family:var(--font-heebo),sans-serif]"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h3 className="text-[18px] font-extrabold text-white">מפתח OpenRouter</h3>
            <p className="mt-1 text-[12.5px] leading-relaxed text-white/55">
              מפתח אחד שפותח עשרות מודלים: GPT, Claude, Grok, DeepSeek ומודלים חינמיים. המפתח נשמר מוצפן ולא מוצג לאף אחד.
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-white/40 hover:text-white" aria-label="סגירה">
            <X className="size-4" />
          </button>
        </div>

        {connected && (
          <div className="mb-4 flex items-center justify-between rounded-2xl border border-[#ff7a45]/25 bg-[#ff7a45]/[0.06] px-3.5 py-2.5 text-[12.5px] text-[#ffd2b8]">
            <span>
              מחובר: <span dir="ltr" className="font-mono">••{last4}</span>
            </span>
            <button type="button" onClick={remove} disabled={busy} className="inline-flex items-center gap-1 text-white/55 hover:text-white">
              <Trash2 className="size-3.5" /> ניתוק
            </button>
          </div>
        )}

        <ol className="mb-4 space-y-1.5 text-[12.5px] text-white/65">
          <li>
            1. נכנסים ל־
            <a href={OPENROUTER_KEYS_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 font-semibold text-[#ffb08a] underline-offset-2 hover:underline">
              openrouter.ai/settings/keys <ExternalLink className="size-3" />
            </a>{" "}
            ומתחברים עם Google.
          </li>
          <li>2. לוחצים Create Key, נותנים שם (למשל Omek) ומעתיקים.</li>
          <li>3. מדביקים כאן. מודלים חינמיים עובדים גם בלי להטעין קרדיט.</li>
        </ol>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
          className="space-y-3"
        >
          <input
            dir="ltr"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder="sk-or-v1-…"
            autoComplete="off"
            spellCheck={false}
            className="h-11 w-full rounded-xl border border-white/[0.12] bg-black/50 px-3 font-mono text-[13px] text-white outline-none placeholder:text-white/25 focus:border-[#ff7a45]/55"
          />
          {msg && <p className={`text-[12.5px] ${msg.ok ? "text-emerald-300" : "text-[#ffb08a]"}`}>{msg.text}</p>}
          <button
            type="submit"
            disabled={busy || !key.trim()}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] text-[14px] font-extrabold text-[#1a0e08] transition disabled:opacity-50"
          >
            <KeyRound className="size-4" /> {busy ? "בודק…" : connected ? "החלפת מפתח" : "חיבור"}
          </button>
        </form>
      </div>
    </div>,
    document.body,
  );
}
