"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Plus } from "lucide-react";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import {
  getShopCoins,
  hydrateShopFromMeta,
  isKitUnlocked,
  KIT_SHOP_EVENT,
  liveSiteKitId,
  syncShopFromServer,
  unlockKit,
} from "@/lib/kit-shop";
import { LIVE_SITE_COIN_PRICE } from "@/lib/kit-shop-constants";
import { createBrowserClient, hasSupabaseEnv } from "@/lib/supabase";
import type { PromptDTO } from "@/lib/types";
import { GoldCoin } from "./GoldCoin";
import { PasteModal } from "./PasteModal";
import { PreviewModal } from "./PreviewModal";
import { PromptCard } from "./PromptCard";
import { SiteHeader } from "./SiteHeader";
import { Toast } from "./Toast";
import { UnlockCelebration } from "./UnlockCelebration";
import { VaultFilterBar } from "./VaultFilterBar";

export function VaultApp() {
  const { isAdmin, ready: adminReady } = useIsAdmin();
  const [prompts, setPrompts] = useState<PromptDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [sort, setSort] = useState<"featured" | "popular" | "recent">(
    "featured",
  );
  const [pasteOpen, setPasteOpen] = useState(false);
  const [selected, setSelected] = useState<PromptDTO | null>(null);
  const [visibleCount, setVisibleCount] = useState(16);
  const loadMoreRef = useRef<HTMLDivElement>(null);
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
  const [unlockBusy, setUnlockBusy] = useState(false);
  const [configError, setConfigError] = useState<string | null>(null);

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
        // Single-flight refresh so admin-granted academy_coins land without
        // racing other tabs and wiping the session.
        const { ensureFreshSession } = await import("@/lib/auth-keepalive");
        const session = await ensureFreshSession(supabase);
        if (cancelled || !session?.user) return;
        hydrateShopFromMeta(
          session.user.user_metadata as Record<string, unknown>,
        );
        // Authoritative sync — fixes Locked UI when server already unlocked.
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

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const res = await fetch("/api/prompts");
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;

        if (!res.ok) {
          setConfigError(
            (data as { error?: string }).error ??
              `Failed to load prompts (${res.status})`,
          );
          setPrompts([]);
          return;
        }

        setConfigError(null);
        setPrompts(
          ((data as { prompts?: PromptDTO[] }).prompts ?? []) as PromptDTO[],
        );
      } catch {
        if (!cancelled) setConfigError("Failed to load prompts (network)");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // /#add → paste modal (admin); /#p=slug → open that prompt
  useEffect(() => {
    function openFromHash() {
      const hash = window.location.hash;
      if (isAdmin && hash === "#add") {
        setPasteOpen(true);
        return;
      }
      if (hash.startsWith("#p=")) {
        const slug = decodeURIComponent(hash.slice(3));
        const found = prompts.find((p) => p.slug === slug);
        if (found) setSelected(found);
      }
    }
    openFromHash();
    window.addEventListener("hashchange", openFromHash);
    return () => window.removeEventListener("hashchange", openFromHash);
  }, [isAdmin, prompts]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = prompts.filter((p) => {
      const catOk = category === "All" || p.category === category;
      if (!catOk) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });

    if (sort === "recent") {
      list = [...list].sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
    } else if (sort === "popular") {
      list = [...list].sort((a, b) => a.title.localeCompare(b.title));
    }

    return list;
  }, [prompts, query, category, sort]);

  function openExisting(id: string) {
    void import("@/lib/auth-fetch")
      .then(({ authFetch }) => authFetch(`/api/prompts/${id}`))
      .then((r) => r.json())
      .then((d) => {
        if (d.prompt) setSelected(d.prompt as PromptDTO);
      })
      .catch(() => {
        /* keep card-level selection */
      });
  }

  async function handleUnlock(prompt: PromptDTO) {
    if (unlockBusy) return;
    const kitId = liveSiteKitId(prompt.slug);

    if (isKitUnlocked(kitId, isAdmin)) {
      setSelected(prompt);
      openExisting(prompt.id);
      return;
    }

    setUnlockBusy(true);
    try {
      const result = await unlockKit(kitId);
      if (!result.ok) {
        // One recovery sync if server already owns it / stale local wallet.
        void syncShopFromServer().then(() => {
          setCoins(getShopCoins());
          setShopTick((t) => t + 1);
          if (isKitUnlocked(kitId, isAdmin)) {
            setCeleb({ title: prompt.title, coinsLeft: getShopCoins() });
            setSelected(prompt);
            openExisting(prompt.id);
          }
        });
        showToast(result.error, "error");
        return;
      }
      setCoins(result.coinsLeft);
      setShopTick((t) => t + 1);
      setCeleb({
        title: prompt.title,
        coinsLeft: isAdmin ? undefined : result.coinsLeft,
      });
      setSelected(prompt);
      openExisting(prompt.id);
    } finally {
      setUnlockBusy(false);
    }
  }

  function clearFilters() {
    setCategory("All");
    setSort("featured");
    setQuery("");
  }

  // shopTick forces re-read after unlock / wallet sync
  void shopTick;
  const displayPrompts = useMemo(
    () =>
      filtered.filter(
        (p) =>
          Boolean(p.mediaUrl?.trim()) ||
          p.mediaType === "live_preview" ||
          Boolean(p.previewHtml && p.previewHtml.length > 40) ||
          Boolean(p.slug),
      ),
    [filtered],
  );

  useEffect(() => {
    setVisibleCount(16);
  }, [query, category, sort]);

  useEffect(() => {
    const el = loadMoreRef.current;
    if (!el || visibleCount >= displayPrompts.length) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setVisibleCount((n) => Math.min(displayPrompts.length, n + 16));
        }
      },
      { rootMargin: "400px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [visibleCount, displayPrompts.length]);

  const selectedLocked =
    adminReady &&
    !isAdmin &&
    Boolean(selected?.isPremium) &&
    !isKitUnlocked(liveSiteKitId(selected?.slug ?? ""), isAdmin);

  return (
    <div className="relative min-h-svh overflow-x-clip bg-black text-white">
      <div
        className="pointer-events-none fixed inset-0 z-0 bg-[radial-gradient(ellipse_80%_50%_at_50%_-10%,rgba(255,255,255,0.06),transparent_55%)]"
        aria-hidden
      />

      <SiteHeader
        active="sites"
        showSearch
        searchValue={query}
        onSearchChange={setQuery}
        rightAction={
          <div className="flex items-center gap-2">
            {adminReady && !isAdmin && (
              <span
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#c4a574]/30 bg-white/[0.04] px-3 text-[12px] font-semibold text-[#ffe0a8]"
                title={`${coins} academy coins`}
              >
                <GoldCoin size={16} />
                {coins}
              </span>
            )}
            <a
              href="/mcp"
              className="hidden h-9 shrink-0 items-center whitespace-nowrap rounded-full border border-white/[0.12] bg-white/[0.04] px-3 text-[12px] font-medium text-white/85 transition hover:bg-white/[0.08] hover:text-white lg:inline-flex"
            >
              Connect MCP
            </a>
          </div>
        }
      />

      <VaultFilterBar
        sort={sort}
        onSortChange={setSort}
        category={category}
        onCategoryChange={setCategory}
        onClear={clearFilters}
      />

      <main className="mobile-dock-clear mobile-pad-x relative z-10 mx-auto max-w-[1400px] pt-5 sm:px-6 sm:pt-8 lg:px-8">
        {configError && (
          <div className="mb-6 rounded-2xl border border-amber-500/25 bg-amber-500/[0.08] px-4 py-3 text-sm text-amber-100">
            {configError}
          </div>
        )}

        {!loading && prompts.length > 0 && adminReady && !isAdmin && (
          <p className="mb-4 text-[12px] text-white/40">
            Sites are locked until you spend academy coins (earned in Studies).
          </p>
        )}

        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="overflow-hidden rounded-[22px] bg-white/[0.03]"
              >
                <div className="aspect-[16/10] animate-pulse bg-white/[0.04]" />
                <div className="h-14 animate-pulse bg-white/[0.02]" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-[28px] border border-dashed border-white/[0.1] bg-white/[0.02] px-6 py-28 text-center">
            <h2 className="text-xl font-semibold tracking-tight">
              {prompts.length === 0 ? "Your vault is empty" : "No prompts match"}
            </h2>
            <p className="mt-2 max-w-md text-sm text-white/40">
              {prompts.length === 0
                ? "Paste a prompt to extract media, mirror it to Supabase, and showcase it."
                : "Try another category or clear the search."}
            </p>
            {isAdmin && prompts.length === 0 && !configError && (
              <button
                type="button"
                onClick={() => setPasteOpen(true)}
                className="mt-7 inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-semibold text-black hover:bg-zinc-200"
              >
                <Plus className="size-4" />
                Add your first prompt
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
              {displayPrompts.slice(0, visibleCount).map((p, i) => (
                <PromptCard
                  key={p.id}
                  prompt={p}
                  number={i + 1}
                  priority={i < 4}
                  shopTick={shopTick}
                  onOpen={(card) => {
                    setSelected(card);
                    void openExisting(card.id);
                  }}
                  onUnlock={(card) => void handleUnlock(card)}
                  onCopied={() => showToast("Prompt copied!")}
                  onVideoCopied={(ok, error) =>
                    showToast(
                      ok
                        ? "Video link copied — paste into chat"
                        : error || "Copy video failed",
                      ok ? "success" : "error",
                    )
                  }
                />
              ))}
            </div>
            {visibleCount < displayPrompts.length && (
              <div ref={loadMoreRef} className="mt-8 flex justify-center">
                <button
                  type="button"
                  onClick={() => setVisibleCount((n) => n + 16)}
                  className="rounded-full border border-white/[0.12] bg-white/[0.04] px-5 py-2 text-[12px] font-semibold text-white/80 transition hover:bg-white/[0.08] hover:text-white"
                >
                  Load more ({displayPrompts.length - visibleCount} left)
                </button>
              </div>
            )}
          </>
        )}
      </main>

      {isAdmin && (
        <PasteModal
          open={pasteOpen}
          onClose={() => setPasteOpen(false)}
          onSaved={(p) => {
            setPrompts((prev) => [p, ...prev.filter((x) => x.id !== p.id)]);
          }}
          onViewExisting={openExisting}
          onToast={showToast}
        />
      )}

      <PreviewModal
        prompt={selected}
        locked={selectedLocked}
        unlockPrice={LIVE_SITE_COIN_PRICE}
        onUnlock={() => {
          if (selected) void handleUnlock(selected);
        }}
        onClose={() => setSelected(null)}
        onCopied={() => showToast("Copied!")}
        onVideoCopied={(ok, error) =>
          showToast(
            ok
              ? "Video link copied — paste into chat"
              : error || "Copy video failed",
            ok ? "success" : "error",
          )
        }
        onUpdated={(p) => {
          setPrompts((prev) => prev.map((x) => (x.id === p.id ? p : x)));
          setSelected(p);
          showToast("HTML saved");
        }}
      />

      <Toast
        visible={Boolean(toast)}
        message={toast?.message ?? ""}
        variant={toast?.variant}
        onClose={() => setToast(null)}
      />

      <UnlockCelebration
        visible={Boolean(celeb)}
        title={celeb?.title ?? ""}
        coinsLeft={celeb?.coinsLeft}
        onDone={() => setCeleb(null)}
      />
    </div>
  );
}
