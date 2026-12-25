"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Clapperboard, Code2, Copy, Download, FileText, Monitor, Smartphone } from "lucide-react";
import {
  deliverableById,
  extractHtml,
  extractRemotion,
  extractScenes,
  extractStoryboard,
  latestDeliverable,
  type CouncilEntry,
  type DeliverableId,
} from "@/lib/omek/council";
import { renderOnBridge, type BridgeState } from "@/lib/omek/council-client";
import { copyPlainText } from "./protected-copy";

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const btn =
  "inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-white/[0.12] bg-white/[0.03] px-3 text-[12px] font-bold text-white/75 transition hover:border-[#ff7a45]/35 hover:text-white";
const btnHot =
  "inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#ff7a45] to-[#ffb35c] px-3.5 text-[12px] font-extrabold text-[#1a0e08] shadow-[0_10px_26px_-14px_rgba(255,122,69,0.95)] transition hover:brightness-110 disabled:opacity-40";

/* ---------- light Markdown, enough for agent answers ---------- */

function Code({ lang, body, collapse }: { lang: string; body: string; collapse: boolean }) {
  const [open, setOpen] = useState(!collapse);
  const [ok, setOk] = useState(false);
  const lines = body.split("\n").length;
  return (
    <div className="my-2 overflow-hidden rounded-xl border border-white/[0.08] bg-black/45">
      <div className="flex items-center gap-2 px-3 py-1.5">
        <button type="button" onClick={() => setOpen((v) => !v)} className="inline-flex min-w-0 items-center gap-1.5 text-[11.5px] font-semibold text-white/55 hover:text-white">
          <ChevronDown className={`size-3.5 transition ${open ? "rotate-180" : ""}`} />
          <span dir="ltr">{lang || "code"}</span>
          <span className="text-white/30">· {lines} שורות</span>
        </button>
        <button
          type="button"
          onClick={async () => {
            setOk(await copyPlainText(body));
            window.setTimeout(() => setOk(false), 1400);
          }}
          className="ms-auto inline-flex items-center gap-1 text-[11px] font-semibold text-[#ff9a6c] hover:text-[#ffb08a]"
        >
          {ok ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
          {ok ? "הועתק" : "העתקה"}
        </button>
      </div>
      {open && (
        <pre className="max-h-[420px] overflow-auto border-t border-white/[0.06] px-3 py-2.5 font-mono text-[12px] leading-[1.65] text-[#f3e6cf]/85" dir="ltr">
          {body}
        </pre>
      )}
    </div>
  );
}

function inline(s: string) {
  const parts = s.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((p, i) =>
    p.startsWith("**") && p.endsWith("**") ? (
      <strong key={i} className="font-bold text-white">
        {p.slice(2, -2)}
      </strong>
    ) : p.startsWith("`") && p.endsWith("`") ? (
      <code key={i} className="rounded bg-white/[0.07] px-1 font-mono text-[0.92em] text-[#ffd7c2]" dir="ltr">
        {p.slice(1, -1)}
      </code>
    ) : (
      p
    ),
  );
}

function Prose({ text }: { text: string }) {
  const lines = text.split("\n");
  return (
    <>
      {lines.map((l, i) => {
        const h = /^(#{1,4})\s+(.*)$/.exec(l);
        if (h) return <p key={i} className={`mt-3 font-extrabold text-white ${h[1].length <= 2 ? "text-[15px]" : "text-[14px]"}`}>{inline(h[2])}</p>;
        const li = /^\s*(?:[-*•]|\d+[.)])\s+(.*)$/.exec(l);
        if (li) {
          const n = /^\s*(\d+)[.)]/.exec(l)?.[1];
          return (
            <p key={i} className="flex gap-2 ps-1">
              <span className="shrink-0 text-[#ff9a6c]/80">{n ? `${n}.` : "•"}</span>
              <span className="min-w-0">{inline(li[1])}</span>
            </p>
          );
        }
        if (/^\s*\|/.test(l)) {
          if (/^\s*\|?\s*:?-{2,}/.test(l)) return null;
          return (
            <p key={i} className="overflow-x-auto whitespace-nowrap border-b border-white/[0.05] py-1 text-[12.5px] text-white/70 [scrollbar-width:none]">
              {l
                .split("|")
                .map((c) => c.trim())
                .filter(Boolean)
                .map((c, j) => (
                  <span key={j} className="me-4 inline-block min-w-[5rem]">
                    {inline(c)}
                  </span>
                ))}
            </p>
          );
        }
        if (!l.trim()) return <div key={i} className="h-2" />;
        return <p key={i}>{inline(l)}</p>;
      })}
    </>
  );
}

/** Agent text: prose with headings and lists; code fences as collapsible blocks. */
export function RichText({ text, collapseCode = false }: { text: string; collapseCode?: boolean }) {
  const segs = useMemo(() => {
    const out: ({ kind: "text"; body: string } | { kind: "code"; lang: string; body: string; open: boolean })[] = [];
    const re = /```([\w-]*)[^\n]*\n([\s\S]*?)(```|$)/g;
    let last = 0;
    for (const m of text.matchAll(re)) {
      if (m.index! > last) out.push({ kind: "text", body: text.slice(last, m.index) });
      out.push({ kind: "code", lang: m[1], body: m[2].replace(/\n$/, ""), open: !m[3] });
      last = m.index! + m[0].length;
    }
    if (last < text.length) out.push({ kind: "text", body: text.slice(last) });
    return out;
  }, [text]);
  return (
    <div className="text-[13.5px] leading-[1.8] text-white/80 [font-family:var(--font-heebo),sans-serif]">
      {segs.map((s, i) =>
        s.kind === "text" ? <Prose key={i} text={s.body} /> : <Code key={i} lang={s.lang} body={s.body} collapse={collapseCode && !s.open} />,
      )}
    </div>
  );
}

/* ---------- the live panel ---------- */

function SitePreview({ html }: { html: string }) {
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [ok, setOk] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || e.data?.type !== "omek-preview-ready") return;
      frame.current?.contentWindow?.postMessage({ type: "omek-preview", html }, "*");
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, [html]);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-xl border border-white/[0.08] bg-black/30 p-0.5" role="tablist" aria-label="גודל תצוגה">
          {(
            [
              ["desktop", "דסקטופ", Monitor],
              ["mobile", "מובייל", Smartphone],
            ] as const
          ).map(([id, l, Icon]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={device === id}
              onClick={() => setDevice(id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-bold transition ${device === id ? "bg-[#ff7a45]/[0.16] text-white" : "text-white/50 hover:text-white"}`}
            >
              <Icon className="size-3.5" />
              {l}
            </button>
          ))}
        </div>
        <div className="ms-auto flex gap-2">
          <button
            type="button"
            className={btn}
            onClick={async () => {
              setOk(await copyPlainText(html));
              window.setTimeout(() => setOk(false), 1500);
            }}
          >
            {ok ? <Check className="size-4" /> : <Copy className="size-4" />}
            {ok ? "הועתק" : "העתק קוד"}
          </button>
          <button type="button" className={btnHot} onClick={() => download("omek-war-room.html", html, "text/html;charset=utf-8")}>
            <Download className="size-4" />
            הורד HTML
          </button>
        </div>
      </div>
      <div className="flex justify-center overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0b0908] p-2">
        <iframe
          key={`${device}:${html.length}:${html.slice(-64)}`}
          ref={frame}
          title="תצוגה חיה של התוצר"
          src="/council-preview.html"
          sandbox="allow-scripts allow-forms allow-popups allow-modals"
          className="h-[min(72svh,760px)] rounded-xl bg-white transition-[width] duration-300"
          style={{ width: device === "mobile" ? 390 : "100%" }}
        />
      </div>
    </div>
  );
}

function VideoPanel({ text, bridge, onToast }: { text: string; bridge: BridgeState; onToast: (m: string, t?: "ok" | "warn") => void }) {
  const [tab, setTab] = useState<"story" | "code">("story");
  const [busy, setBusy] = useState(false);
  const [video, setVideo] = useState<{ url: string; engine: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const story = extractStoryboard(text);
  const code = extractRemotion(text);
  const scenes = extractScenes(text);
  const online = bridge.status === "online";
  const canRender = online && bridge.health.capabilities.render && (Boolean(scenes) || (Boolean(code) && bridge.health.capabilities.remotion));

  async function render() {
    setBusy(true);
    setErr(null);
    try {
      const v = await renderOnBridge({ spec: scenes, remotionCode: code, engine: "auto" });
      setVideo(v);
      onToast(v.engine === "remotion" ? "הסרטון רונדר ב-Remotion" : "הסרטון רונדר ב-FFmpeg");
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-xl border border-white/[0.08] bg-black/30 p-0.5" role="tablist">
          {(
            [
              ["story", "תסריט וסטוריבורד", FileText],
              ["code", "קוד Remotion", Code2],
            ] as const
          ).map(([id, l, Icon]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-bold transition ${tab === id ? "bg-[#ff7a45]/[0.16] text-white" : "text-white/50 hover:text-white"}`}
            >
              <Icon className="size-3.5" />
              {l}
            </button>
          ))}
        </div>
        <button type="button" className={`${btn} ms-auto`} onClick={() => download("omek-video.md", text, "text/markdown;charset=utf-8")}>
          <Download className="size-4" />
          הורדה
        </button>
      </div>

      <div className="rounded-2xl border border-[#ff7a45]/20 bg-[#ff7a45]/[0.04] p-3.5">
        {canRender ? (
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className={btnHot} disabled={busy} onClick={() => void render()}>
              <Clapperboard className={`size-4 ${busy ? "animate-pulse" : ""}`} />
              {busy ? "מרנדר במחשב שלך…" : "רנדר סרטון MP4 עכשיו"}
            </button>
            <p className="text-[12px] text-white/50">
              {bridge.status === "online" && bridge.health.capabilities.remotion && code ? "ירונדר בפרויקט ה-Remotion שלך." : `${scenes?.scenes.length ?? 0} סצנות, רינדור מהיר ב-FFmpeg במחשב שלך.`}
            </p>
          </div>
        ) : (
          <p className="text-[12px] leading-relaxed text-white/50">
            {online
              ? "כדי לרנדר צריך FFmpeg במחשב (או פרויקט Remotion), ותוצר עם רשימת סצנות."
              : "חברו את ה-Bridge עם FFmpeg או Remotion כדי לרנדר MP4 ישירות מכאן. בינתיים אפשר להעתיק את קוד ה-Remotion."}
          </p>
        )}
        {err && <p className="mt-2 text-[12px] text-[#ffb08a]">{err}</p>}
        {video && (
          <div className="mt-3 flex flex-col items-center gap-2">
            <video src={video.url} controls playsInline className="max-h-[60svh] rounded-xl border border-white/[0.1] bg-black" />
            <a href={video.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#ff9a6c] hover:text-[#ffb08a]">
              <Download className="size-3.5" />
              פתיחה והורדה של ה-MP4
            </a>
          </div>
        )}
      </div>

      <div className="mt-3 max-h-[60svh] overflow-y-auto rounded-2xl border border-white/[0.06] bg-black/25 p-4">
        {tab === "story" ? (
          <RichText text={story || "אין עדיין תסריט."} />
        ) : code ? (
          <Code lang="tsx" body={code} collapse={false} />
        ) : (
          <p className="text-[13px] text-white/45">הבמאי עוד לא החזיר קוד Remotion.</p>
        )}
      </div>
    </div>
  );
}

function DocPanel({ text, deliverable }: { text: string; deliverable: DeliverableId }) {
  const [ok, setOk] = useState(false);
  const name = deliverable === "app" ? "omek-app.md" : "omek-campaign.md";
  return (
    <div>
      <div className="mb-3 flex justify-end gap-2">
        <button
          type="button"
          className={btn}
          onClick={async () => {
            setOk(await copyPlainText(text));
            window.setTimeout(() => setOk(false), 1500);
          }}
        >
          {ok ? <Check className="size-4" /> : <Copy className="size-4" />}
          {ok ? "הועתק" : "העתקה"}
        </button>
        <button type="button" className={btnHot} onClick={() => download(name, text, "text/markdown;charset=utf-8")}>
          <Download className="size-4" />
          הורדה כקובץ
        </button>
      </div>
      <div className="max-h-[72svh] overflow-y-auto rounded-2xl border border-white/[0.06] bg-black/25 p-4 sm:p-5">
        <RichText text={text} />
      </div>
    </div>
  );
}

export function DeliverablePanel({
  deliverable,
  entries,
  bridge,
  working,
  onToast,
}: {
  deliverable: DeliverableId;
  entries: CouncilEntry[];
  bridge: BridgeState;
  working: boolean;
  onToast: (m: string, t?: "ok" | "warn") => void;
}) {
  const latest = latestDeliverable(entries, deliverable);
  const d = deliverableById(deliverable);
  const html = latest && deliverable === "site" ? extractHtml(latest.entry.text) : null;

  return (
    <section className="os-panel relative min-w-0 overflow-clip rounded-[28px] p-4 sm:p-5" aria-label="תוצר חי">
      <div className="pointer-events-none absolute -top-20 left-10 h-40 w-72 rounded-full bg-[#ff7a45]/10 blur-[80px]" aria-hidden />
      <div className="relative mb-4 flex items-center gap-2">
        <span className={`size-2 rounded-full ${working ? "animate-pulse bg-[#ff7a45]" : latest ? "bg-emerald-300" : "bg-white/25"}`} />
        <h2 className="text-[16px] font-extrabold text-white [font-family:var(--font-heebo),sans-serif]">תוצר חי</h2>
        <span className="text-[12px] text-white/40 [font-family:var(--font-heebo),sans-serif]">· {d.label}</span>
        {latest && (
          <span
            className={`ms-auto rounded-full px-2.5 py-1 text-[11px] font-bold [font-family:var(--font-heebo),sans-serif] ${
              latest.final ? "bg-emerald-400/10 text-emerald-300" : "bg-white/[0.06] text-white/55"
            }`}
          >
            {latest.final ? `סופי · סבב ${latest.entry.round}` : "טיוטה של האדריכל"}
          </span>
        )}
      </div>

      <div className="relative">
        {!latest ? (
          <div className="flex min-h-[320px] flex-col items-center justify-center rounded-2xl border border-dashed border-white/[0.1] bg-black/20 px-6 text-center [font-family:var(--font-heebo),sans-serif]">
            <p className="text-[14px] font-bold text-white/70">{working ? "הצוות עובד על זה…" : "כאן יופיע התוצר"}</p>
            <p className="mt-1.5 max-w-xs text-[12.5px] leading-relaxed text-white/40">
              {deliverable === "site"
                ? "הטיוטה של האדריכל מוצגת מיד, והגרסה של הבמאי מחליפה אותה בסוף הסבב."
                : "הטיוטה של האדריכל מוצגת כאן, והבמאי מחליף אותה בגרסה הסופית."}
            </p>
          </div>
        ) : deliverable === "site" ? (
          html ? (
            <SitePreview html={html} />
          ) : (
            <p className="rounded-xl border border-white/[0.08] bg-black/25 p-4 text-[13px] text-white/55 [font-family:var(--font-heebo),sans-serif]">
              לא נמצא מסמך HTML שלם בתשובה האחרונה. אפשר להריץ סבב נוסף ולבקש מהבמאי להחזיר את כל הקוד.
            </p>
          )
        ) : deliverable === "video" ? (
          <VideoPanel key={latest.entry.id} text={latest.entry.text} bridge={bridge} onToast={onToast} />
        ) : (
          <DocPanel text={latest.entry.text} deliverable={deliverable} />
        )}
      </div>
    </section>
  );
}
