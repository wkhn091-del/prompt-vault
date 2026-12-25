"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ClipboardPaste, ExternalLink, Gift, KeyRound, Trash2, X } from "lucide-react";
import { authFetch } from "@/lib/auth-fetch";
import { PROVIDERS, SUBSCRIPTIONS, SUB_PREFIX, type ModelsResponse, type ProviderId } from "@/lib/omek/ai/model-options";

export type HubTab = ProviderId | "subscription";

const TABS: { id: HubTab; label: string }[] = [
  { id: "openrouter", label: "OpenRouter" },
  { id: "gemini", label: "Gemini" },
  { id: "anthropic", label: "Claude" },
  { id: "openai", label: "ChatGPT" },
  { id: "xai", label: "Grok" },
  { id: "subscription", label: "יש לי מנוי" },
];

/** Where each provider's key is saved. Gemini keeps its original endpoint. */
const KEY_ENDPOINT: Record<ProviderId, string> = {
  openrouter: "/api/os/providers/openrouter",
  gemini: "/api/os/assistant/key",
  anthropic: "/api/os/providers/anthropic",
  openai: "/api/os/providers/openai",
  xai: "/api/os/providers/xai",
};

export function ProviderHub({
  data,
  tab: initialTab,
  onClose,
  onChanged,
  onPick,
  onOpenGeminiGuide,
}: {
  data: ModelsResponse | null;
  tab: HubTab;
  onClose: () => void;
  /** A key was saved or removed: reload the model list. */
  onChanged: () => void;
  /** Select a model (subscription mode). */
  onPick: (id: string) => void;
  onOpenGeminiGuide?: () => void;
}) {
  const [tab, setTab] = useState<HubTab>(initialTab);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-[120] flex items-end justify-center bg-black/70 p-3 backdrop-blur-sm sm:items-center" onMouseDown={onClose}>
      <div
        dir="rtl"
        role="dialog"
        aria-modal="true"
        aria-label="חבר ספק / מנוי"
        onMouseDown={(e) => e.stopPropagation()}
        className="flex max-h-[92svh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-white/[0.1] bg-[#120d0a] shadow-[0_30px_80px_rgba(0,0,0,0.6)] [font-family:var(--font-heebo),sans-serif]"
      >
        <div className="flex items-start justify-between gap-3 px-5 pb-3 pt-5">
          <div>
            <h3 className="text-[18px] font-extrabold text-white">חבר ספק / מנוי</h3>
            <p className="mt-1 text-[12.5px] leading-relaxed text-white/55">
              כל ספק שמחברים פותח את כל המודלים שלו בתפריט. המפתחות נשמרים מוצפנים, ולא מוצגים לאף אחד.
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-white/40 hover:text-white" aria-label="סגירה">
            <X className="size-4" />
          </button>
        </div>

        <div role="tablist" className="flex gap-1 overflow-x-auto px-5 pb-3 [scrollbar-width:none]">
          {TABS.map((t) => {
            const connected = t.id !== "subscription" && data?.providers[t.id].connected;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-3 py-1.5 text-[12px] font-semibold transition ${
                  tab === t.id
                    ? "border-[#ff7a45]/50 bg-[#ff7a45]/[0.14] text-white"
                    : "border-white/[0.1] text-white/60 hover:border-white/25 hover:text-white"
                }`}
              >
                {connected && <Check className="size-3 text-emerald-300" />}
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="overflow-y-auto border-t border-white/[0.07] px-5 pb-5 pt-4">
          {tab === "subscription" ? (
            <SubscriptionPanel
              onPick={(id) => {
                onPick(id);
                onClose();
              }}
            />
          ) : (
            <KeyPanel
              key={tab}
              provider={tab}
              data={data}
              onChanged={onChanged}
              onDone={onClose}
              onOpenGeminiGuide={onOpenGeminiGuide}
            />
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

function KeyPanel({
  provider,
  data,
  onChanged,
  onDone,
  onOpenGeminiGuide,
}: {
  provider: ProviderId;
  data: ModelsResponse | null;
  onChanged: () => void;
  onDone: () => void;
  onOpenGeminiGuide?: () => void;
}) {
  const meta = PROVIDERS.find((p) => p.id === provider)!;
  const status = data?.providers[provider];
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function save() {
    if (!key.trim() || busy) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await authFetch(KEY_ENDPOINT[provider], { method: "POST", body: JSON.stringify({ key }) });
      const body = (await res.json().catch(() => ({}))) as { message?: string; hint?: string };
      if (!res.ok) {
        setMsg({ ok: false, text: [body.message, body.hint].filter(Boolean).join(" ") || "החיבור נכשל. נסו שוב." });
        return;
      }
      setKey("");
      setMsg({ ok: true, text: `${meta.name} מחובר. המודלים שלו פתוחים עכשיו בתפריט.` });
      onChanged();
      window.setTimeout(onDone, 1100);
    } catch {
      setMsg({ ok: false, text: "אין חיבור לשרת. נסו שוב." });
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (busy) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await authFetch(KEY_ENDPOINT[provider], { method: "DELETE" });
      if (res.ok) {
        onChanged();
        setMsg({ ok: true, text: "המפתח נותק." });
      } else {
        setMsg({ ok: false, text: "המחיקה נכשלה. נסו שוב." });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="mb-3 flex items-center gap-2">
        <h4 className="text-[15px] font-extrabold text-white">{meta.name}</h4>
        {meta.free && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/[0.12] px-2 py-0.5 text-[10.5px] font-bold text-emerald-300">
            <Gift className="size-3" /> חינם
          </span>
        )}
      </div>
      <p className="mb-3 text-[12.5px] leading-relaxed text-white/60">{meta.blurb}</p>

      {status?.connected && (
        <div className="mb-3 flex items-center justify-between rounded-2xl border border-[#ff7a45]/25 bg-[#ff7a45]/[0.06] px-3.5 py-2.5 text-[12.5px] text-[#ffd2b8]">
          <span>
            מחובר: <span dir="ltr" className="font-mono">••{status.last4}</span>
          </span>
          <button type="button" onClick={remove} disabled={busy} className="inline-flex items-center gap-1 text-white/55 hover:text-white">
            <Trash2 className="size-3.5" /> ניתוק
          </button>
        </div>
      )}

      <a
        href={meta.keysUrl}
        target="_blank"
        rel="noreferrer"
        className="mb-2 inline-flex items-center gap-1.5 rounded-xl border border-white/[0.12] bg-white/[0.03] px-3 py-2 text-[12.5px] font-semibold text-[#ffb08a] transition hover:border-[#ff7a45]/45"
      >
        <ExternalLink className="size-3.5" /> פתיחת <span dir="ltr">{meta.keysLabel}</span>
      </a>
      <ol className="mb-4 space-y-1 text-[12.5px] leading-relaxed text-white/65">
        <li>1. {meta.steps[0]}</li>
        <li>2. {meta.steps[1]}</li>
      </ol>
      {provider === "gemini" && onOpenGeminiGuide && (
        <button type="button" onClick={onOpenGeminiGuide} className="mb-4 -mt-2 text-[12px] font-semibold text-white/45 underline underline-offset-2 hover:text-white/80">
          צריכים הדרכה צעד-אחר-צעד עם תמונות?
        </button>
      )}

      {data && !data.storage ? (
        <p className="rounded-xl border border-white/[0.1] px-3 py-2.5 text-[12.5px] text-white/55">חיבור מפתחות עוד לא הופעל באתר הזה.</p>
      ) : (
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
            placeholder={meta.placeholder}
            autoComplete="off"
            spellCheck={false}
            aria-label={`מפתח ${meta.name}`}
            className="h-11 w-full rounded-xl border border-white/[0.12] bg-black/50 px-3 font-mono text-[13px] text-white outline-none placeholder:text-white/25 focus:border-[#ff7a45]/55"
          />
          {msg && <p className={`text-[12.5px] ${msg.ok ? "text-emerald-300" : "text-[#ffb08a]"}`}>{msg.text}</p>}
          <button
            type="submit"
            disabled={busy || !key.trim()}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] text-[14px] font-extrabold text-[#1a0e08] transition disabled:opacity-50"
          >
            <KeyRound className="size-4" /> {busy ? "בודק מול הספק…" : status?.connected ? "החלפת מפתח" : "חיבור"}
          </button>
        </form>
      )}
    </div>
  );
}

function SubscriptionPanel({ onPick }: { onPick: (id: string) => void }) {
  return (
    <div>
      <h4 className="mb-2 text-[15px] font-extrabold text-white">יש לי מנוי (Claude / ChatGPT / Gemini)</h4>
      <p className="mb-3 text-[12.5px] leading-relaxed text-white/60">
        מנוי אישי לא נותן מפתח API, אבל אפשר לעבוד איתו: האדריכל אורז את כל ההקשר (הנחיות, ערכת המותג, השיחה והבקשה), מעתיק ופותח לכם את
        האתר. מדביקים בחזרה את התשובה, והיא נכנסת לשיחה כאילו נוצרה כאן.
      </p>
      <ol className="mb-4 space-y-1 text-[12.5px] text-white/60">
        <li>1. בוחרים את המנוי וכותבים בקשה כרגיל.</li>
        <li>2. לוחצים «העתק ופתח», מדביקים שם (Ctrl+V) ושולחים.</li>
        <li>3. מעתיקים את התשובה ומדביקים בתיבה «הדבק כאן את התשובה שקיבלת».</li>
      </ol>
      <div className="grid gap-2">
        {SUBSCRIPTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => onPick(`${SUB_PREFIX}${s.id}`)}
            className="flex items-center justify-between rounded-2xl border border-white/[0.1] bg-white/[0.03] px-4 py-3 text-start transition hover:border-[#ff7a45]/45 hover:bg-[#ff7a45]/[0.06]"
          >
            <span className="text-[13.5px] font-bold text-white/90">{s.label}</span>
            <ClipboardPaste className="size-4 text-[#ffb08a]" />
          </button>
        ))}
      </div>
    </div>
  );
}
