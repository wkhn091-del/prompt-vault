"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BadgePercent,
  CreditCard,
  Heart,
  LogOut,
  Mail,
} from "lucide-react";
import {
  clearEmail,
  getSavedEmail,
  initialsFromEmail,
  saveEmail,
} from "@/lib/auth-local";
import { createBrowserClient, hasSupabaseEnv } from "@/lib/supabase";

const MENU = [
  { href: "/", label: "Saved Prompts", icon: Heart },
  { href: "/login", label: "Manage Plan", icon: CreditCard },
  { href: "/mcp", label: "Affiliate Dashboard", icon: BadgePercent },
  { href: "/login", label: "Contact us", icon: Mail },
] as const;

export function AccountMenu() {
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState<string | null>(null);
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    let cancelled = false;
    let unsub: (() => void) | undefined;

    async function hydrate() {
      let next = getSavedEmail();
      if (hasSupabaseEnv()) {
        try {
          const supabase = createBrowserClient();
          const { ensureFreshSession } = await import("@/lib/auth-keepalive");
          const session = await ensureFreshSession(supabase);
          const sessionEmail = session?.user?.email ?? null;
          if (sessionEmail) {
            saveEmail(sessionEmail);
            next = sessionEmail;
          }
          const { data: sub } = supabase.auth.onAuthStateChange(
            (event, session) => {
              const e = session?.user?.email ?? null;
              if (e) {
                saveEmail(e);
                setEmail(e);
                return;
              }
              // Only clear on real sign-out — never on mid-refresh nulls.
              if (event === "SIGNED_OUT") {
                clearEmail();
                setEmail(null);
              }
            },
          );
          unsub = () => sub.subscription.unsubscribe();
        } catch {
          /* ignore */
        }
      }
      if (!cancelled) setEmail(next);
    }

    void hydrate();
    return () => {
      cancelled = true;
      unsub?.();
    };
  }, []);

  useLayoutEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }
    function place() {
      const btn = btnRef.current;
      if (!btn) return;
      const r = btn.getBoundingClientRect();
      setPos({
        top: r.bottom + 10,
        right: Math.max(8, window.innerWidth - r.right),
      });
    }
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      const t = e.target as Node;
      if (rootRef.current?.contains(t)) return;
      const menu = document.getElementById("pv-account-menu");
      if (menu?.contains(t)) return;
      setOpen(false);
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

  async function signOut() {
    clearEmail();
    setEmail(null);
    setOpen(false);
    if (hasSupabaseEnv()) {
      try {
        await createBrowserClient().auth.signOut();
      } catch {
        /* ignore */
      }
    }
    router.push("/login");
  }

  const initials = initialsFromEmail(email);
  const signedIn = Boolean(email);

  function onAvatarClick() {
    if (!signedIn) {
      router.push("/login");
      return;
    }
    setOpen((v) => !v);
  }

  const menu =
    open &&
    signedIn &&
    mounted &&
    pos &&
    createPortal(
      <div
        id="pv-account-menu"
        role="menu"
        style={{ top: pos.top, right: pos.right }}
        className="fixed z-[300] w-[min(260px,calc(100vw-16px))] overflow-hidden rounded-2xl border border-white/[0.1] bg-[#121214] py-2 shadow-[0_24px_60px_-16px_rgba(0,0,0,0.95)]"
      >
        <div className="border-b border-white/[0.08] px-4 py-3">
          <p className="truncate text-[14px] font-semibold text-white">
            {email}
          </p>
        </div>

        <div className="py-1.5">
          {MENU.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.label}
                href={item.href}
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-center gap-3 px-4 py-2.5 text-[14px] text-white/85 transition hover:bg-white/[0.06]"
              >
                <Icon className="size-4 text-white/45" strokeWidth={1.75} />
                {item.label}
              </Link>
            );
          })}
        </div>

        <div className="border-t border-white/[0.08] pt-1.5">
          <button
            type="button"
            role="menuitem"
            onClick={() => void signOut()}
            className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-[14px] text-white/85 transition hover:bg-white/[0.06]"
          >
            <LogOut className="size-4 text-white/45" strokeWidth={1.75} />
            Log Out
          </button>
        </div>
      </div>,
      document.body,
    );

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        ref={btnRef}
        type="button"
        onClick={onAvatarClick}
        aria-expanded={open}
        aria-haspopup="menu"
        title={signedIn ? "Account" : "Sign in"}
        aria-label={signedIn ? "Account menu" : "Sign in"}
        className="flex size-10 items-center justify-center rounded-full bg-[#1e3a5f] text-[12px] font-semibold tracking-wide text-white transition ring-offset-2 ring-offset-black hover:ring-2 hover:ring-white/20"
      >
        {initials}
      </button>
      {menu}
    </div>
  );
}
