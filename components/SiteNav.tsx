"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search } from "lucide-react";
import { cn } from "@/lib/cn";
import { Logo } from "@/components/ui/Logo";
import { usePlatform } from "@/hooks/usePlatform";
import CommandPalette from "@/components/site/CommandPalette";
import { DRAWERS, type DrawerKey } from "@/components/site/catalog";
import OfflineBanner from "@/components/offline/OfflineBanner";

const PAGES = [
  { href: "/tools", label: "All tools" },
  { href: "/features", label: "Features" },
  { href: "/faq", label: "FAQ" },
  { href: "/privacy", label: "Privacy" },
];

const DRAWER_TABS: { key: DrawerKey; tone: string }[] = [
  { key: "image", tone: "bg-image text-white hover:bg-[#245739]" },
  { key: "pdf", tone: "bg-pdf text-white hover:bg-[#1c4177]" },
];

const menuTone: Record<DrawerKey, string> = {
  image: "bg-image text-white",
  pdf: "bg-pdf text-white",
};

/**
 * Slim ink bar: wordmark, the Image and PDF drawer tabs, other pages, and
 * tool search (Ctrl K / ⌘ K). On narrow screens a "Menu" button opens a
 * native popover listing every tool, so Esc and tapping outside just work.
 */
export default function SiteNav() {
  const pathname = usePathname();
  const { modKey, isTouch, ready } = usePlatform();
  const paletteRef = useRef<HTMLDialogElement>(null);
  const menuRef = useRef<HTMLElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  /** null until checked; false on browsers without the Popover API (then React shows/hides the menu). */
  const [popoverSupport, setPopoverSupport] = useState<boolean | null>(null);
  const menuId = "site-menu";

  const isCurrent = (href: string) => pathname === href;
  const toolCategory = Object.values(DRAWERS).find((d) => d.tools.some((t) => t.href === pathname))?.key;
  /** The drawer tab stays "open" on its hub and on every tool inside it. */
  const inDrawer = (key: DrawerKey) => pathname === DRAWERS[key].href || toolCategory === key;

  const openPalette = useCallback(() => {
    const dialog = paletteRef.current;
    if (!dialog || dialog.open) return;
    if (popoverSupport && menuRef.current?.matches(":popover-open")) menuRef.current.hidePopover();
    if (popoverSupport === false) setMenuOpen(false);
    dialog.showModal();
    dialog.querySelector<HTMLInputElement>("input[role=combobox]")?.focus();
  }, [popoverSupport]);

  // Ctrl K / ⌘ K opens tool search from anywhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openPalette();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openPalette]);

  // Track the menu popover so the button can say "Close".
  useEffect(() => {
    const menu = menuRef.current;
    const supported = Object.hasOwn(HTMLElement.prototype, "popover");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time feature detection on the client
    setPopoverSupport(supported);
    if (!menu || !supported) return;
    const onToggle = (e: Event) => setMenuOpen((e as ToggleEvent).newState === "open");
    menu.addEventListener("toggle", onToggle);
    return () => menu.removeEventListener("toggle", onToggle);
  }, []);

  // Close the menu after following one of its links.
  useEffect(() => {
    const menu = menuRef.current;
    if (popoverSupport && menu?.matches(":popover-open")) menu.hidePopover();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- closing the fallback menu on navigation
    if (popoverSupport === false) setMenuOpen(false);
  }, [pathname, popoverSupport]);

  const shortcut = ready && !isTouch ? `${modKey} K` : null;

  return (
    <>
    <header className="sticky top-0 z-50 bg-ink text-white">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-2 px-3 sm:gap-4 sm:px-6">
        <Link
          href="/"
          aria-current={pathname === "/" ? "page" : undefined}
          className="target -ml-1 flex shrink-0 items-center rounded-md px-1 focus-visible:outline-marker"
        >
          <Logo tone="light" stack />
          <span className="sr-only"> home</span>
        </Link>

        <nav aria-label="Main" className="hidden h-full items-end gap-1 self-stretch md:ml-4 md:flex">
          {DRAWER_TABS.map(({ key, tone }) => {
            const drawer = DRAWERS[key];
            const current = isCurrent(drawer.href);
            const open = inDrawer(key);
            return (
              <Link
                key={key}
                href={drawer.href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "relative flex items-center gap-2 whitespace-nowrap rounded-t-[9px] px-3 font-semibold lg:px-4 transition-[height,background-color] duration-150 focus-visible:outline-marker",
                  // An open drawer's tab rises and joins the paper below it.
                  open ? "h-11 bg-paper text-ink" : cn("h-9", tone),
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn("size-2 rounded-full", open ? (key === "image" ? "bg-image" : "bg-pdf") : "bg-white/70")}
                />
                {drawer.label}
              </Link>
            );
          })}
          <span aria-hidden="true" className="mx-2 mb-3 h-5 w-px bg-white/25" />
          {PAGES.map((page) => (
            <Link
              key={page.href}
              href={page.href}
              aria-current={isCurrent(page.href) ? "page" : undefined}
              className={cn(
                "mb-1.5 flex h-9 items-center whitespace-nowrap rounded-md px-2 text-sm font-medium text-white/80 hover:text-white focus-visible:outline-marker lg:px-3",
                "aria-[current=page]:text-white aria-[current=page]:underline aria-[current=page]:decoration-2 aria-[current=page]:underline-offset-[6px]",
                page.href === "/privacy" && "hidden lg:flex",
              )}
            >
              {page.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={openPalette}
            aria-haspopup="dialog"
            aria-keyshortcuts="Control+K Meta+K"
            className="target inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-md border border-white/25 px-2.5 text-sm min-[380px]:px-3 font-semibold text-white hover:border-white/60 hover:bg-white/10 focus-visible:outline-marker"
          >
            <Search aria-hidden className="size-4" />
            <span className="sr-only min-[380px]:not-sr-only">
              Search<span className="hidden lg:inline"> tools</span>
            </span>
            {shortcut && (
              <kbd className="hidden rounded-sm border border-white/25 px-1.5 py-px font-sans text-xs font-medium text-white/75 xl:inline">
                {shortcut}
              </kbd>
            )}
          </button>
          <button
            type="button"
            popoverTarget={menuId}
            aria-expanded={popoverSupport === false ? menuOpen : undefined}
            onClick={popoverSupport === false ? () => setMenuOpen((o) => !o) : undefined}
            className="target inline-flex h-9 items-center rounded-md bg-white px-3 text-sm font-bold text-ink hover:bg-paper focus-visible:outline-marker md:hidden"
          >
            {menuOpen ? "Close" : "Menu"}
          </button>
        </div>
      </div>

      {/* Narrow screens: every tool, grouped by drawer. Native popover = Esc and tap-outside close it. */}
      <nav
        ref={menuRef}
        id={menuId}
        popover="auto"
        hidden={popoverSupport === true ? undefined : !menuOpen}
        aria-label="Site menu"
        className={cn(
          "fixed inset-x-0 top-14 bottom-auto z-50 m-0 max-h-[calc(100dvh-3.5rem)] w-full max-w-none overflow-y-auto overscroll-contain",
          "border-0 border-b border-rule-strong bg-paper p-0 text-ink shadow-lift",
        )}
      >
        <div className="mx-auto flex max-w-xl flex-col gap-6 px-4 pt-4 pb-8">
          <button
            type="button"
            onClick={openPalette}
            className="target flex h-12 w-full items-center gap-2 rounded-md border border-rule-strong bg-card px-3 text-left text-ink-3"
          >
            <Search aria-hidden className="size-4 text-ink-2" />
            Find a tool…
          </button>

          {DRAWER_TABS.map(({ key }) => {
            const drawer = DRAWERS[key];
            return (
              <section key={key} aria-labelledby={`menu-${key}`}>
                <div className="flex items-center justify-between gap-3">
                  <h2 id={`menu-${key}`}>
                    <Link
                      href={drawer.href}
                      aria-current={isCurrent(drawer.href) ? "page" : undefined}
                      className={cn(
                        "target inline-flex items-center rounded-t-md px-3 font-type text-sm font-bold uppercase tracking-wide",
                        menuTone[key],
                        "aria-[current=page]:underline aria-[current=page]:underline-offset-4",
                      )}
                    >
                      {drawer.label}
                    </Link>
                  </h2>
                  <span className="font-type text-xs text-ink-3 tabular">{drawer.tools.length} tools</span>
                </div>
                <ul role="list" className="divide-y divide-rule border-y-2 border-ink/80">
                  {drawer.tools.map((tool) => (
                    <li key={tool.href}>
                      <Link
                        href={tool.href}
                        aria-current={isCurrent(tool.href) ? "page" : undefined}
                        className={cn(
                          "target flex items-center justify-between gap-3 py-2.5 font-semibold text-ink",
                          "aria-[current=page]:font-black",
                        )}
                      >
                        {tool.title}
                        {isCurrent(tool.href) && (
                          <span className="font-type text-xs font-bold uppercase text-ink-3">You are here</span>
                        )}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}

          <ul role="list" className="flex flex-wrap gap-x-5 gap-y-1 border-t border-rule pt-4">
            {PAGES.map((page) => (
              <li key={page.href}>
                <Link
                  href={page.href}
                  aria-current={isCurrent(page.href) ? "page" : undefined}
                  className="target inline-flex items-center font-semibold text-ink-2 hover:text-ink aria-[current=page]:text-ink aria-[current=page]:underline aria-[current=page]:decoration-2 aria-[current=page]:underline-offset-4"
                >
                  {page.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </nav>

      <CommandPalette dialogRef={paletteRef} showKeyHints={ready && !isTouch} />
    </header>
    {/* Outside the sticky header: it scrolls away with the page instead of taking screen space. */}
    <OfflineBanner />
    </>
  );
}
