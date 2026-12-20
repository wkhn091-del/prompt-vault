"use client";

import Link from "next/link";
import { Search } from "lucide-react";
import { AccountMenu } from "./AccountMenu";
import { BrandLogo } from "./BrandLogo";
import { MobileNav } from "./MobileNav";

type SiteHeaderProps = {
  active?:
    | "sites"
    | "tools"
    | "websites"
    | "backgrounds"
    | "animations"
    | "mcp"
    | "login"
    | "library"
    | "forge"
    | "studio";
  showSearch?: boolean;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  rightAction?: React.ReactNode;
};

/** Primary desktop nav — English only, no duplicate MCP/3D/Submit/Contact. */
const LEFT_LINKS = [
  { href: "/", label: "Home", id: "sites" },
  { href: "/tools", label: "Tools", id: "tools" },
  { href: "/websites", label: "Sites", id: "websites" },
  { href: "/animations", label: "Animations", id: "animations" },
  { href: "/backgrounds", label: "Backgrounds", id: "backgrounds" },
  { href: "/library", label: "Library", id: "library" },
  { href: "/forge", label: "Forge", id: "forge" },
  { href: "/studio", label: "Studio", id: "studio" },
  { href: "/go/academy", label: "Studies", id: "learn" },
  { href: "/mcp", label: "MCP", id: "mcp" },
] as const;

export function SiteHeader({
  active = "sites",
  showSearch = false,
  searchValue = "",
  onSearchChange,
  rightAction,
}: SiteHeaderProps) {
  return (
    <>
      <header
        className="sticky top-0 z-[80] border-b border-white/[0.06] bg-black/95 backdrop-blur-md"
        style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
      >
        <div className="mobile-pad-x mx-auto flex h-[52px] w-full max-w-[1400px] items-center gap-2.5 sm:h-[72px] sm:gap-5 sm:px-6 lg:px-8">
          <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-5">
            <Link
              href="/"
              className="group flex min-w-0 shrink-0 items-center gap-2 sm:gap-2.5"
            >
              <BrandLogo
                size={32}
                priority
                className="size-7 shadow-[0_0_0_1px_rgba(255,255,255,0.12)] sm:size-8"
              />
              <span className="truncate text-[14px] font-medium tracking-[-0.02em] text-white lowercase sm:text-[16px]">
                promptvault
              </span>
            </Link>

            <nav className="hidden min-w-0 items-center gap-1 overflow-x-auto lg:flex">
              {LEFT_LINKS.map((link) => {
                const on =
                  (active === "sites" && link.id === "sites") ||
                  (active === "tools" && link.id === "tools") ||
                  (active === "websites" && link.id === "websites") ||
                  (active === "animations" && link.id === "animations") ||
                  (active === "backgrounds" && link.id === "backgrounds") ||
                  (active === "mcp" && link.id === "mcp") ||
                  (active === "library" && link.id === "library") ||
                  (active === "forge" && link.id === "forge") ||
                  (active === "studio" && link.id === "studio");
                return (
                  <Link
                    key={link.id}
                    href={link.href}
                    className={`shrink-0 rounded-full px-3.5 py-2 text-[14px] transition ${
                      on
                        ? "font-semibold text-white"
                        : "font-medium text-white/45 hover:text-white/80"
                    }`}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {showSearch && (
              <div className="relative hidden lg:block">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 size-3.5 -translate-y-1/2 text-white/35" />
                <input
                  value={searchValue}
                  onChange={(e) => onSearchChange?.(e.target.value)}
                  placeholder="Search…"
                  className="h-9 w-[160px] rounded-full border border-white/[0.08] bg-white/[0.04] py-2 pl-10 pr-3 text-[13px] text-white outline-none transition placeholder:text-white/30 focus:border-white/20 focus:bg-white/[0.06] xl:w-[220px]"
                />
              </div>
            )}

            {rightAction ?? (
              <Link
                href="/mcp"
                className="hidden h-9 shrink-0 items-center whitespace-nowrap rounded-full border border-white/[0.12] bg-white/[0.04] px-3 text-[12px] font-medium text-white/85 transition hover:bg-white/[0.08] hover:text-white lg:inline-flex"
              >
                Connect MCP
              </Link>
            )}

            <AccountMenu />
          </div>
        </div>

        {showSearch && (
          <div className="mobile-pad-x border-t border-white/[0.05] pb-2.5 pt-2 lg:hidden">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-white/35" />
              <input
                value={searchValue}
                onChange={(e) => onSearchChange?.(e.target.value)}
                placeholder="Search prompts…"
                enterKeyHint="search"
                className="h-11 w-full rounded-full border border-white/[0.1] bg-white/[0.04] py-2 pl-11 pr-4 text-[16px] text-white outline-none transition placeholder:text-white/30 focus:border-white/22 focus:bg-white/[0.07]"
              />
            </div>
          </div>
        )}
      </header>
      <MobileNav
        active={
          active === "login"
            ? "sites"
            : active === "library" || active === "forge" || active === "studio"
              ? "os"
              : active
        }
      />
    </>
  );
}
