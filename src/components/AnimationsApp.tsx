"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  Copy,
  Download,
  ExternalLink,
  Lock,
  X,
} from "lucide-react";
import { ANIMATION_KITS, type AnimationKit } from "@/lib/animation-kits";
import {
  getShopCoins,
  hydrateShopFromMeta,
  syncShopFromServer,
  isKitUnlocked,
  KIT_SHOP_EVENT,
  unlockKit,
} from "@/lib/kit-shop";
import {
  hasLocalLivePreview,
  localLivePreviewHtml,
  localLivePreviewSrc,
} from "@/lib/live-registry";
import { createBrowserClient, hasSupabaseEnv } from "@/lib/supabase";
import type { PromptDTO } from "@/lib/types";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { GoldCoin } from "./GoldCoin";
import { ModeSwitcher } from "./ModeSwitcher";
import { PreviewModal } from "./PreviewModal";
import { SiteHeader } from "./SiteHeader";
import { ScaledLivePreview } from "./ScaledLivePreview";
import { Toast } from "./Toast";
import { UnlockCelebration } from "./UnlockCelebration";

type AnimSource = "mine" | "vault" | "files";

function isFilePack(kit: AnimationKit): boolean {
  if (kit.htmlUrl) return false;
  return Boolean(
    kit.zipUrl || kit.mdUrl || (kit.files && kit.files.length > 0),
  );
}

function SourceMenu({
  source,
  mineCount,
  vaultCount,
  filesCount,
  onChange,
}: {
  source: AnimSource;
  mineCount: number;
  vaultCount: number;
  filesCount: number;
  onChange: (s: AnimSource) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const label =
    source === "mine" ? "Mine" : source === "files" ? "ZIP" : "Vault";

  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative z-[60] shrink-0 self-start sm:self-auto">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/[0.12] bg-white/[0.04] px-3.5 text-[13px] font-medium text-white/90 transition hover:bg-white/[0.08]"
      >
        {label}
        <ChevronDown
          className={`size-3 opacity-55 transition ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-[calc(100%+6px)] z-[80] min-w-[168px] overflow-hidden rounded-xl border border-white/[0.1] bg-[#141416] py-1 shadow-[0_16px_40px_-12px_rgba(0,0,0,0.9)]"
        >
          {(
            [
              { id: "mine" as const, label: "Mine", count: mineCount },
              { id: "vault" as const, label: "Vault", count: vaultCount },
              {
                id: "files" as const,
                label: "ZIP / Files",
                count: filesCount,
              },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              role="menuitem"
              onClick={() => {
                onChange(opt.id);
                setOpen(false);
              }}
              className={`flex w-full items-center justify-between gap-4 px-3.5 py-2.5 text-left text-[13px] font-medium transition hover:bg-white/[0.06] ${
                opt.id === source ? "text-white" : "text-white/50"
              }`}
            >
              <span>{opt.label}</span>
              <span className="font-mono text-[11px] text-white/35">
                {opt.count}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function resolveHtml(p: PromptDTO): string | null {
  if (localLivePreviewSrc(p.slug)) return null;
  if (p.previewHtml && p.previewHtml.trim().length > 40) return p.previewHtml;
  return localLivePreviewHtml(p.slug);
}

function resolveLiveSrc(p: PromptDTO): string | null {
  return localLivePreviewSrc(p.slug);
}

function hasAnimationPreview(p: PromptDTO): boolean {
  return Boolean(
    resolveLiveSrc(p) ||
      resolveHtml(p) ||
      hasLocalLivePreview(p.slug) ||
      p.mediaType === "live_preview" ||
      (p.mediaUrl &&
        (p.mediaType === "video" ||
          /\.(mp4|webm|mov)(\?|#|$)/i.test(p.mediaUrl))),
  );
}

function FormatButton({
  label,
  icon,
  onClick,
  href,
  primary,
  done,
}: {
  label: React.ReactNode;
  icon: React.ReactNode;
  onClick?: (e: React.MouseEvent) => void;
  href?: string;
  primary?: boolean;
  done?: boolean;
}) {
  const className = primary
    ? "inline-flex flex-1 items-center justify-center gap-1.5 rounded-[10px] bg-white px-3 py-2 text-[11px] font-bold text-black transition hover:bg-zinc-200"
    : "inline-flex flex-1 items-center justify-center gap-1.5 rounded-[10px] border border-white/[0.12] bg-white/[0.04] px-3 py-2 text-[11px] font-semibold text-white/80 transition hover:bg-white/[0.08]";

  if (href) {
    return (
      <a
        href={href}
        download
        target="_blank"
        rel="noreferrer"
        className={className}
        onClick={(e) => e.stopPropagation()}
      >
        {done ? <Check className="size-3.5 text-emerald-500" /> : icon}
        {done ? "Done" : label}
      </a>
    );
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick?.(e);
      }}
      className={className}
    >
      {done ? <Check className="size-3.5 text-emerald-500" /> : icon}
      {done ? "Copied" : label}
    </button>
  );
}

/** Full-screen interactive kit — scroll / click inside the live HTML. */
function KitBrowseModal({
  kit,
  onClose,
  onCopied,
}: {
  kit: AnimationKit;
  onClose: () => void;
  onCopied: (msg: string) => void;
}) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function copyMd() {
    if (!kit.mdUrl) return;
    try {
      const res = await fetch(kit.mdUrl);
      const text = await res.text();
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onCopied("Copied");
      setTimeout(() => setCopied(false), 1600);
    } catch {
      onCopied("Could not copy");
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-stretch justify-center p-0 sm:items-center sm:p-4">
      <button
        type="button"
        aria-label="Close"
        className="absolute inset-0 bg-black/80 backdrop-blur-xl"
        onClick={onClose}
      />
      <div
        className="relative z-10 flex h-[100svh] w-full max-w-[1280px] flex-col overflow-hidden bg-black sm:h-[min(90vh,900px)] sm:flex-row sm:rounded-[24px] sm:border sm:border-white/[0.08]"
        style={{
          paddingTop: "env(safe-area-inset-top)",
          paddingLeft: "env(safe-area-inset-left)",
          paddingRight: "env(safe-area-inset-right)",
        }}
      >
        <div className="relative min-h-[44dvh] max-h-[55dvh] min-w-0 flex-1 bg-[#0d0d10] sm:max-h-none sm:min-h-0">
          {kit.htmlUrl ? (
            <ScaledLivePreview
              src={kit.htmlUrl}
              title={kit.title}
              mode="modal"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-white/40">
              No HTML preview
            </div>
          )}
        </div>
        <aside
          className="flex w-full shrink-0 flex-col overflow-y-auto border-t border-white/[0.08] p-5 sm:w-[280px] sm:border-l sm:border-t-0"
          style={{
            paddingBottom:
              "max(1.25rem, calc(0.75rem + env(safe-area-inset-bottom)))",
            WebkitOverflowScrolling: "touch",
          }}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-mono text-[11px] text-white/40">
                #{kit.number} · {kit.category}
              </p>
              <h2 className="mt-1 text-[18px] font-semibold text-white">
                {kit.title}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="flex size-9 items-center justify-center rounded-full border border-white/15 text-white/50 hover:text-white"
            >
              <X className="size-4" />
            </button>
          </div>
          <p className="mt-3 text-[12px] leading-relaxed text-white/40">
            Scroll and click inside the live HTML on the left.
          </p>
          <div className="mt-auto flex flex-col gap-2 pt-6">
            {kit.htmlUrl && (
              <a
                href={kit.htmlUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-[10px] border border-white/[0.12] px-4 py-3 text-[13px] font-semibold text-white/80 hover:bg-white/[0.06]"
              >
                <ExternalLink className="size-3.5" />
                Open full tab
              </a>
            )}
            {kit.zipUrl && (
              <a
                href={kit.zipUrl}
                download
                className={`inline-flex items-center justify-center gap-2 rounded-[10px] px-4 py-3 text-[13px] font-semibold ${
                  kit.htmlUrl
                    ? "border border-white/[0.12] text-white/80 hover:bg-white/[0.06]"
                    : "bg-white font-bold text-black hover:bg-zinc-200"
                }`}
              >
                <Download className="size-3.5" />
                Download ZIP
              </a>
            )}
            {(kit.files ?? []).map((file) => (
              <a
                key={file.url}
                href={file.url}
                download
                className="inline-flex items-center justify-center gap-2 rounded-[10px] border border-white/[0.12] px-4 py-3 text-[13px] font-semibold text-white/80 hover:bg-white/[0.06]"
              >
                <Download className="size-3.5" />
                {file.label}
              </a>
            ))}
            {kit.mdUrl && (
              <button
                type="button"
                onClick={() => void copyMd()}
                className="inline-flex items-center justify-center gap-2 rounded-[10px] bg-white px-4 py-3 text-[13px] font-bold text-black hover:bg-zinc-200"
              >
                {copied ? (
                  <Check className="size-3.5 text-emerald-600" />
                ) : (
                  <Copy className="size-3.5" />
                )}
                {copied ? "Copied" : "Copy"}
              </button>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

function CoinBadge({
  price,
  unlocked,
  adminFree,
}: {
  price: number;
  unlocked: boolean;
  adminFree?: boolean;
}) {
  return (
    <span className="absolute right-3 top-3 z-10 inline-flex items-center gap-1 rounded-full border border-[#c4a574]/45 bg-[linear-gradient(160deg,#1a1410_0%,#0a0806_100%)] px-2 py-0.5 font-mono text-[11px] font-extrabold text-[#ffe0a8] shadow-[inset_0_1px_0_rgba(255,224,168,0.12)] backdrop-blur-md">
      {adminFree
        ? "Admin · Free"
        : unlocked
          ? "Unlocked"
          : (
              <>
                {price}
                <GoldCoin size={14} />
              </>
            )}
    </span>
  );
}

function KitCard({
  kit,
  onOpen,
  onCopied,
  onUnlock,
  unlocked,
  eager = false,
  adminFree = false,
  hideShopUi = false,
}: {
  kit: AnimationKit;
  onOpen: () => void;
  onCopied: (msg: string) => void;
  onUnlock: () => void;
  unlocked: boolean;
  eager?: boolean;
  adminFree?: boolean;
  hideShopUi?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const price = kit.coinPrice ?? 100;
  const locked = !hideShopUi && !unlocked;

  async function copyMd(e: React.MouseEvent) {
    e.stopPropagation();
    if (locked || !kit.mdUrl) return;
    try {
      const res = await fetch(kit.mdUrl);
      const text = await res.text();
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onCopied("Copied");
      setTimeout(() => setCopied(false), 1600);
    } catch {
      onCopied("Could not copy");
    }
  }

  const [posterFailed, setPosterFailed] = useState(false);
  const showPoster =
    Boolean(kit.posterOnly || kit.posterUrl) &&
    Boolean(kit.posterUrl) &&
    !posterFailed;

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={() => {
        if (locked) onUnlock();
        else onOpen();
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          if (locked) onUnlock();
          else onOpen();
        }
      }}
      className="group flex min-w-0 cursor-pointer flex-col overflow-hidden rounded-[22px] border border-white/[0.09] bg-[#0a0a0c] transition hover:border-white/20"
    >
      <div className="relative isolate aspect-[16/10] overflow-hidden bg-[#111]">
        <span className="absolute left-3 top-3 z-10 inline-flex min-w-9 items-center justify-center rounded-[10px] border border-white/20 bg-black/75 px-2.5 py-1 font-mono text-[13px] font-bold tracking-tight text-white backdrop-blur-md">
          #{kit.number}
        </span>
        {!hideShopUi && (
          <CoinBadge price={price} unlocked={unlocked} adminFree={adminFree} />
        )}
        {showPoster && kit.posterUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={kit.posterUrl}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
            loading={eager ? "eager" : "lazy"}
            decoding="async"
            onError={() => setPosterFailed(true)}
          />
        ) : locked ? (
          <div
            className="absolute inset-0 bg-gradient-to-br from-[#1a1a1e] to-[#0a0a0c]"
            aria-hidden
          />
        ) : (
          /* Never mount live iframes in the grid — freezes Vault ~10s on open */
          <div className="flex h-full flex-col items-center justify-center gap-2 px-4 text-center">
            {kit.htmlUrl ? (
              <>
                <div className="size-7 rounded-full bg-white/12" />
                <p className="text-[12px] font-medium text-white/45">
                  Live kit · tap to open
                </p>
              </>
            ) : (
              <>
                <Download className="size-7 text-white/35" />
                <p className="text-[12px] font-medium text-white/45">
                  {[
                    kit.zipUrl ? "ZIP" : null,
                    kit.mdUrl ? "MD" : null,
                    ...(kit.files?.map((f) => f.label) ?? []),
                  ]
                    .filter(Boolean)
                    .join(" · ") || "File pack"}
                </p>
              </>
            )}
          </div>
        )}
        {locked && (
          <div className="pointer-events-none absolute inset-0 z-[5] flex flex-col items-center justify-center gap-1.5 bg-gradient-to-t from-black/50 via-black/15 to-transparent">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#c4a574]/45 bg-black/65 px-3 py-1.5 text-[12px] font-extrabold text-[#ffe0a8] shadow-[0_8px_24px_rgba(0,0,0,0.35)] backdrop-blur-[2px]">
              <Lock className="size-3.5" />
              {price}
              <GoldCoin size={16} />
            </span>
            <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-white/60">
              Locked
            </span>
          </div>
        )}
      </div>

      <div className="relative z-[1] flex flex-col gap-3 bg-[#0a0a0c] px-4 py-3.5">
        <div className="min-w-0">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/35">
            #{kit.number} · {kit.category}
          </p>
          <h3 className="mt-1 truncate text-[15px] font-semibold tracking-tight text-white">
            {kit.title}
          </h3>
          {!hideShopUi && (
            <p className="mt-1 text-[11px] text-white/40">
              {unlocked
                ? "Owned · copy & download free"
                : "Locked · earn coins in Learn"}
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {locked ? (
            <FormatButton
              label={
                <>
                  Unlock · {price}
                  <GoldCoin size={14} />
                </>
              }
              icon={<Lock className="size-3.5" />}
              onClick={(e) => {
                e.stopPropagation();
                onUnlock();
              }}
              primary
            />
          ) : (
            <>
              {kit.htmlUrl && (
                <FormatButton
                  label="Enter"
                  icon={<ExternalLink className="size-3.5" />}
                  onClick={onOpen}
                />
              )}
              {kit.zipUrl && (
                <FormatButton
                  label="ZIP"
                  icon={<Download className="size-3.5" />}
                  href={kit.zipUrl}
                  primary={!kit.htmlUrl && !kit.mdUrl}
                />
              )}
              {(kit.files ?? []).map((file) => (
                <FormatButton
                  key={file.url}
                  label={file.label}
                  icon={<Download className="size-3.5" />}
                  href={file.url}
                />
              ))}
              {kit.mdUrl && (
                <FormatButton
                  label="Copy"
                  icon={<Copy className="size-3.5" />}
                  onClick={(e) => void copyMd(e)}
                  primary={!kit.htmlUrl}
                  done={copied}
                />
              )}
            </>
          )}
        </div>
      </div>
    </article>
  );
}

function PromptAnimationCard({
  prompt,
  html,
  src,
  number,
  onOpen,
  onCopied,
  eager = false,
}: {
  prompt: PromptDTO;
  html?: string;
  src?: string;
  number: number;
  onOpen: () => void;
  onCopied: () => void;
  eager?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  async function copyPrompt(e: React.MouseEvent) {
    e.stopPropagation();
    try {
      let text = prompt.promptText;
      if (!text) {
        const { authFetch } = await import("@/lib/auth-fetch");
        const res = await authFetch(`/api/prompts/${prompt.id}`);
        const data = await res.json();
        text = (data.prompt?.promptText as string | undefined) || "";
      }
      if (!text) return;
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onCopied();
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* ignore */
    }
  }

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen();
        }
      }}
      className="group flex min-w-0 flex-col overflow-hidden rounded-[22px] border border-white/[0.09] bg-[#0a0a0c] transition hover:border-white/20"
    >
      <div className="relative isolate aspect-[16/10] overflow-hidden bg-[#111]">
        <span className="absolute left-3 top-3 z-10 inline-flex min-w-9 items-center justify-center rounded-[10px] border border-white/20 bg-black/75 px-2.5 py-1 font-mono text-[13px] font-bold tracking-tight text-white backdrop-blur-md">
          #{number}
        </span>
        {prompt.mediaUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={prompt.mediaUrl}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#141416] px-4">
            <div className="size-7 rounded-full bg-white/12" />
            <p className="line-clamp-2 text-center text-[11px] font-medium text-white/35">
              {html || src ? "Live · tap to open" : prompt.title}
            </p>
          </div>
        )}
      </div>

      <div className="relative z-[1] flex flex-col gap-3 bg-[#0a0a0c] px-4 py-3.5">
        <div className="min-w-0">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/35">
            #{number} · {prompt.category}
          </p>
          <h3 className="mt-1 truncate text-[15px] font-semibold tracking-tight text-white">
            {prompt.title}
          </h3>
        </div>

        <div className="flex flex-wrap gap-2">
          <FormatButton
            label="Enter"
            icon={<ExternalLink className="size-3.5" />}
            onClick={onOpen}
          />
          <FormatButton
            label="Copy"
            icon={<Copy className="size-3.5" />}
            onClick={copyPrompt}
            primary
            done={copied}
          />
        </div>
      </div>
    </article>
  );
}

export function AnimationsApp() {
  const { isAdmin, ready: adminReady } = useIsAdmin();
  const [prompts, setPrompts] = useState<PromptDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [source, setSource] = useState<AnimSource>("mine");
  const [visibleCount, setVisibleCount] = useState(12);
  const [selected, setSelected] = useState<PromptDTO | null>(null);
  const [selectedKit, setSelectedKit] = useState<AnimationKit | null>(null);
  const [shopTick, setShopTick] = useState(0);
  const [coins, setCoins] = useState(0);
  const [toast, setToast] = useState<{
    message: string;
    variant: "success" | "error" | "info";
  } | null>(null);
  const [celeb, setCeleb] = useState<{
    title: string;
    coinsLeft?: number;
  } | null>(null);

  const showToast = useCallback(
    (message: string, variant: "success" | "error" | "info" = "success") => {
      setToast({ message, variant });
    },
    [],
  );

  useEffect(() => {
    const bump = () => {
      setShopTick((t) => t + 1);
      setCoins(getShopCoins());
    };
    bump();
    window.addEventListener(KIT_SHOP_EVENT, bump);
    window.addEventListener("storage", bump);
    return () => {
      window.removeEventListener(KIT_SHOP_EVENT, bump);
      window.removeEventListener("storage", bump);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!hasSupabaseEnv()) return;
      try {
        const supabase = createBrowserClient();
        const { ensureFreshSession } = await import("@/lib/auth-keepalive");
        await ensureFreshSession(supabase);
        const { data } = await supabase.auth.getUser();
        if (cancelled || !data.user) return;
        hydrateShopFromMeta(
          data.user.user_metadata as Record<string, unknown>,
        );
        await syncShopFromServer();
        if (cancelled) return;
        setCoins(getShopCoins());
        setShopTick((t) => t + 1);
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function tryUnlock(kit: AnimationKit) {
    if (isKitUnlocked(kit.id, isAdmin)) return;
    const result = await unlockKit(kit.id);
    if (!result.ok) {
      showToast(result.error, "error");
      return;
    }
    setCoins(result.coinsLeft);
    setShopTick((t) => t + 1);
    setCeleb({
      title: kit.title,
      coinsLeft: isAdmin ? undefined : result.coinsLeft,
    });
  }

  useEffect(() => {
    const ctrl = new AbortController();
    (async () => {
      const { loadPromptsList } = await import("@/lib/fetch-prompts");
      const result = await loadPromptsList(ctrl.signal);
      if (ctrl.signal.aborted) return;
      setPrompts(result.prompts);
      setLoading(false);
    })();
    return () => {
      ctrl.abort();
    };
  }, []);

  useEffect(() => {
    setVisibleCount(12);
  }, [source]);

  const vaultAnimations = useMemo(() => {
    return prompts
      .map((p) => ({
        prompt: p,
        html: resolveHtml(p) ?? undefined,
        src: resolveLiveSrc(p) ?? undefined,
      }))
      .filter(
        (x) =>
          Boolean(x.src) ||
          Boolean(x.html) ||
          hasAnimationPreview(x.prompt),
      );
  }, [prompts]);

  const kits = ANIMATION_KITS;
  const htmlKits = useMemo(
    () => kits.filter((k) => Boolean(k.htmlUrl)),
    [kits],
  );
  const filePacks = useMemo(() => kits.filter(isFilePack), [kits]);
  const listLen =
    source === "mine"
      ? htmlKits.length
      : source === "files"
        ? filePacks.length
        : vaultAnimations.length;
  const showKits =
    source === "mine"
      ? htmlKits.slice(0, visibleCount)
      : source === "files"
        ? filePacks.slice(0, visibleCount)
        : ([] as AnimationKit[]);
  const showVault =
    source === "vault"
      ? vaultAnimations.slice(0, visibleCount)
      : ([] as typeof vaultAnimations);

  return (
    <div className="relative min-h-svh overflow-x-clip bg-black text-white">
      <SiteHeader active="animations" />

      <div className="relative z-50 border-b border-white/[0.06] bg-black/40 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1400px] items-center justify-start gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
          <ModeSwitcher active="animations" />
        </div>
      </div>

      <main className="mobile-dock-clear mobile-pad-x relative z-10 mx-auto max-w-[1400px] pt-6 sm:px-6 sm:pt-8 lg:px-8 lg:pt-10">
        <div className="mb-8 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.28em] text-white/45">
              Live HTML · ZIP · MD
            </p>
            <h1 className="mt-2 text-[clamp(2.4rem,7vw,4.5rem)] font-extrabold tracking-tight text-white">
              Animations
            </h1>
            {adminReady && !isAdmin && (
              <p className="mt-3 text-[14px] leading-relaxed text-white/45">
                Kits are locked until you spend academy coins (earned in Learn).
              </p>
            )}
          </div>

          <div className="flex flex-col items-stretch gap-3 sm:items-end">
            {adminReady && !isAdmin && (
              <div
                className="inline-flex min-h-[36px] items-center gap-2 self-end rounded-full border border-[#c4a574]/45 bg-[linear-gradient(160deg,#1a1410_0%,#0a0806_55%,#120e0a_100%)] py-1 ps-3.5 pe-1.5 shadow-[inset_0_1px_0_rgba(255,224,168,0.14),0_6px_18px_rgba(0,0,0,0.4)]"
                title={`${coins} academy coins`}
              >
                <span className="font-mono text-[13px] font-extrabold tabular-nums text-[#ffe0a8] [direction:ltr]">
                  {coins}
                </span>
                <GoldCoin size={26} />
              </div>
            )}
            <SourceMenu
              source={source}
              mineCount={htmlKits.length}
              vaultCount={vaultAnimations.length}
              filesCount={filePacks.length}
              onChange={setSource}
            />
          </div>
        </div>

        <p className="mb-5 font-mono text-[11px] uppercase tracking-[0.18em] text-white/35">
          {source === "mine"
            ? `My kits · live HTML from your folder`
            : source === "files"
              ? `ZIP & files · packs without live HTML`
              : `Vault HTML · Haldoren, Blendy, …`}
        </p>

        {loading && source === "vault" ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="aspect-[16/10] animate-pulse rounded-[22px] bg-white/[0.04]"
              />
            ))}
          </div>
        ) : listLen === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/[0.12] px-6 py-20 text-center text-white/45">
            {source === "mine"
              ? "No personal kits yet."
              : source === "files"
                ? "No ZIP / file packs yet."
                : "No vault HTML animations yet."}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {showKits.map((kit, i) => {
                const unlocked = isKitUnlocked(kit.id, isAdmin);
                // shopTick forces re-read after unlock
                void shopTick;
                return (
                  <KitCard
                    key={kit.id}
                    kit={kit}
                    eager={false}
                    adminFree={isAdmin}
                    hideShopUi={!adminReady || isAdmin}
                    unlocked={unlocked}
                    onOpen={() => setSelectedKit(kit)}
                    onUnlock={() => tryUnlock(kit)}
                    onCopied={(msg) => showToast(msg)}
                  />
                );
              })}
              {showVault.map(({ prompt, html, src }, i) => (
                <PromptAnimationCard
                  key={prompt.id}
                  prompt={prompt}
                  html={html}
                  src={src}
                  number={i + 1}
                  eager={false}
                  onOpen={() => setSelected(prompt)}
                  onCopied={() => showToast("Copied")}
                />
              ))}
            </div>
            {visibleCount < listLen && (
              <div className="mt-8 flex justify-center">
                <button
                  type="button"
                  onClick={() => setVisibleCount((n) => n + 9)}
                  className="rounded-full border border-white/[0.12] bg-white/[0.04] px-5 py-2 text-[12px] font-semibold text-white/80 transition hover:bg-white/[0.08] hover:text-white"
                >
                  Load more ({listLen - visibleCount} left)
                </button>
              </div>
            )}
          </>
        )}
      </main>

      {selectedKit && isKitUnlocked(selectedKit.id, isAdmin) && (
        <KitBrowseModal
          kit={selectedKit}
          onClose={() => setSelectedKit(null)}
          onCopied={(msg) => showToast(msg)}
        />
      )}

      <PreviewModal
        prompt={selected}
        preferHtml
        onClose={() => setSelected(null)}
        onCopied={() => showToast("Copied")}
        onToast={(message, kind) =>
          showToast(message, kind === "error" ? "error" : "success")
        }
        onUpdated={(p) => {
          setSelected(p);
          setPrompts((prev) => prev.map((x) => (x.id === p.id ? p : x)));
        }}
        onVideoCopied={(ok, error) => {
          if (ok) showToast("Video link copied");
          else showToast(error || "Could not copy video", "error");
        }}
      />

      {toast && (
        <Toast
          message={toast.message}
          visible
          variant={toast.variant}
          onClose={() => setToast(null)}
        />
      )}

      <UnlockCelebration
        visible={Boolean(celeb)}
        title={celeb?.title ?? ""}
        coinsLeft={celeb?.coinsLeft}
        onDone={() => setCeleb(null)}
      />
    </div>
  );
}
