"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Cpu, KeyRound, Lock, Plug, Search } from "lucide-react";
import { TAG_LABEL, type ModelGroup, type ModelOption, type ModelTag, type ModelsResponse } from "@/lib/omek/ai/model-options";
import type { HubTab } from "./ProviderHub";

const GROUPS: { id: ModelGroup; title: string }[] = [
  { id: "auto", title: "ברירת מחדל" },
  { id: "subscription", title: "עבודה עם המנוי שלך (בלי API)" },
  { id: "local", title: "במחשב הזה" },
  { id: "gemini", title: "Google Gemini" },
  { id: "openrouter", title: "OpenRouter" },
  { id: "anthropic", title: "Anthropic · Claude" },
  { id: "openai", title: "OpenAI · GPT" },
  { id: "xai", title: "xAI · Grok" },
];

type Filter = "all" | ModelTag;
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "הכל" },
  { id: "free", label: TAG_LABEL.free },
  { id: "yours", label: TAG_LABEL.yours },
  { id: "locked", label: "נעולים" },
];

const HEBREW = /[\u0590-\u05FF]/;

/** Long provider lists show this many rows until expanded or searched. */
const PREVIEW_ROWS = 40;

const TAG_STYLE: Record<ModelTag, string> = {
  free: "bg-emerald-400/[0.12] text-emerald-300",
  yours: "bg-[#ff7a45]/[0.14] text-[#ffc4a3]",
  locked: "bg-white/[0.06] text-white/45",
};

export function ModelPicker({
  data,
  value,
  onChange,
  onConnect,
}: {
  data: ModelsResponse | null;
  value: string;
  onChange: (id: string) => void;
  /** Open the provider hub (at a provider's tab). */
  onConnect: (tab?: HubTab) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [expanded, setExpanded] = useState<Set<ModelGroup>>(new Set());
  const [pos, setPos] = useState<{ top: number; right: number; width: number; maxH: number } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const current = data?.options.find((o) => o.id === value) ?? data?.options[0];

  useEffect(() => {
    if (!open) return;
    // The chat card clips overflow, so the menu is portaled and pinned under the button.
    const place = () => {
      const r = rootRef.current?.getBoundingClientRect();
      if (!r) return;
      const width = Math.min(380, window.innerWidth - 24);
      const right = Math.min(Math.max(12, window.innerWidth - r.right), window.innerWidth - width - 12);
      setPos({ top: r.bottom + 8, right, width, maxH: Math.max(260, window.innerHeight - r.bottom - 24) });
    };
    place();
    const t = window.setTimeout(() => searchRef.current?.focus(), 30);
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (!rootRef.current?.contains(target) && !menuRef.current?.contains(target)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    // Page scroll moves the menu with its button; it closes only once the button leaves the screen.
    const onScroll = (e: Event) => {
      if (menuRef.current?.contains(e.target as Node)) return;
      const r = rootRef.current?.getBoundingClientRect();
      if (!r || r.bottom < 0 || r.top > window.innerHeight) setOpen(false);
      else place();
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open]);

  const groups = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    return GROUPS.map((g) => {
      const items = data.options.filter((o) => {
        if (o.group !== g.id) return false;
        if (filter !== "all" && !o.tags.includes(filter)) return false;
        if (q && !`${o.label} ${o.note} ${o.id}`.toLowerCase().includes(q)) return false;
        return true;
      });
      return { ...g, items };
    }).filter((g) => g.items.length);
  }, [data, query, filter]);

  function pick(o: ModelOption) {
    setOpen(false);
    if (!o.available) {
      onConnect(o.provider);
      return;
    }
    onChange(o.id);
  }

  const searching = query.trim().length > 0;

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
        <span className="truncate" dir={HEBREW.test(current?.label ?? "א") ? "rtl" : "auto"}>{current?.label ?? "אוטומטי"}</span>
        <ChevronDown className={`size-3.5 shrink-0 text-white/40 transition ${open ? "rotate-180" : ""}`} />
      </button>

      {open && pos && createPortal(
        <div
          ref={menuRef}
          dir="rtl"
          style={{ top: pos.top, right: pos.right, width: pos.width, maxHeight: Math.min(600, pos.maxH) }}
          className="fixed z-[110] flex flex-col overflow-hidden rounded-2xl border border-white/[0.1] bg-[#120d0a]/98 shadow-[0_24px_60px_rgba(0,0,0,0.55)] backdrop-blur-xl [font-family:var(--font-heebo),sans-serif]"
        >
          <div className="space-y-2 border-b border-white/[0.08] p-2">
            <label className="flex h-9 items-center gap-2 rounded-xl border border-white/[0.1] bg-black/40 px-2.5 focus-within:border-[#ff7a45]/45">
              <Search className="size-3.5 shrink-0 text-white/35" />
              <input
                ref={searchRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="חיפוש מודל (למשל opus, gpt-5, flash)"
                className="min-w-0 flex-1 bg-transparent text-[12.5px] text-white outline-none placeholder:text-white/30"
                aria-label="חיפוש מודל"
              />
            </label>
            <div className="flex gap-1" role="radiogroup" aria-label="סינון">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  role="radio"
                  aria-checked={filter === f.id}
                  onClick={() => setFilter(f.id)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                    filter === f.id ? "bg-[#ff7a45]/[0.18] text-white" : "text-white/50 hover:bg-white/[0.05] hover:text-white/80"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div role="listbox" className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5">
            {!data && <p className="px-3 py-4 text-[12px] text-white/45">טוען מודלים…</p>}
            {data && !groups.length && <p className="px-3 py-4 text-[12px] text-white/45">לא נמצא מודל כזה.</p>}
            {groups.map(({ id, title, items }) => {
              const provider = id === "auto" || id === "subscription" || id === "local" ? null : id;
              const status = provider ? data?.providers[provider] : null;
              const showAll = searching || expanded.has(id);
              const shown = showAll ? items : items.slice(0, PREVIEW_ROWS);
              return (
                <div key={id} className="py-1">
                  <div className="flex items-center justify-between gap-2 px-3 pb-1 pt-1.5">
                    <p className="text-[10.5px] font-bold uppercase tracking-wide text-white/35">{title}</p>
                    {provider &&
                      (status?.connected ? (
                        <span className="text-[10.5px] text-emerald-300/80">
                          מחובר <span dir="ltr" className="font-mono">••{status.last4}</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setOpen(false);
                            onConnect(provider);
                          }}
                          className="text-[10.5px] font-semibold text-[#ffb08a] hover:underline"
                        >
                          חיבור
                        </button>
                      ))}
                  </div>
                  {shown.map((o) => (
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
                        <span className="flex items-center gap-1.5">
                          <span
                            className={`truncate text-[13px] font-semibold ${o.available ? "text-white/90" : "text-white/45"}`}
                            dir={HEBREW.test(o.label) ? "rtl" : "auto"}
                          >
                            {o.label}
                          </span>
                          {o.tags.map((t) => (
                            <span key={t} className={`shrink-0 rounded-full px-1.5 py-px text-[9.5px] font-bold ${TAG_STYLE[t]}`}>
                              {TAG_LABEL[t]}
                            </span>
                          ))}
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
                  {!showAll && items.length > PREVIEW_ROWS && (
                    <button
                      type="button"
                      onClick={() => setExpanded((s) => new Set(s).add(id))}
                      className="w-full rounded-xl px-3 py-1.5 text-start text-[11.5px] font-semibold text-white/45 hover:bg-white/[0.04] hover:text-white/75"
                    >
                      עוד {items.length - PREVIEW_ROWS} מודלים…
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <div className="border-t border-white/[0.08] p-1.5">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onConnect();
              }}
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-[12px] font-semibold text-[#ffb08a] transition hover:bg-[#ff7a45]/[0.08]"
            >
              <Plug className="size-3.5" /> חבר ספק / מנוי
              <KeyRound className="ms-auto size-3.5 text-white/30" />
            </button>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
