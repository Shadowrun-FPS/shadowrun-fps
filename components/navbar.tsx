"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { DownloadButton } from "@/components/download-button";
import { useEffect, useState, useCallback } from "react";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetTitle,
  SheetHeader,
  SheetDescription,
} from "@/components/ui/sheet";
import {
  Menu,
  X,
  Calendar,
  HelpCircle,
  Home,
  Swords,
  Trophy,
  Flame,
  GitCompare,
} from "lucide-react";


// Feature flag check
export const ENABLE_DOWNLOAD_PAGE =
  process.env.NEXT_PUBLIC_ENABLE_DOWNLOAD_PAGE === "true";

interface NavLink {
  title: string;
  href: string;
  Icon: React.ComponentType<{ className?: string }>;
  /** Extra path prefixes that should light this link up. */
  alsoActiveFor?: readonly string[];
  /** When true, only the exact path (or alsoActiveFor prefixes) is active. */
  exact?: boolean;
  /**
   * False for the pages with very large payloads: Next would otherwise download
   * each one in the background on every page view, just because it is in the menu.
   */
  prefetch?: false;
}

/**
 * Single source of truth for desktop and mobile nav. Order follows how people
 * use the site: ranked stats first, then community and support. Download is
 * a separate call-to-action, not a link in this list.
 */
const NAV_LINKS: readonly NavLink[] = [
  { title: "Leaderboard", href: "/leaderboard", Icon: Trophy, exact: true, alsoActiveFor: ["/players"], prefetch: false },
  { title: "Matches", href: "/matches", Icon: Swords, exact: true, prefetch: false },
  { title: "Rivals", href: "/leaderboard/rivals", Icon: Flame },
  { title: "Compare", href: "/leaderboard/compare", Icon: GitCompare },
  { title: "Events", href: "/events", Icon: Calendar, exact: true },
  { title: "Troubleshoot", href: "/troubleshoot", Icon: HelpCircle, exact: true },
];

function isLinkActive(pathname: string, link: NavLink): boolean {
  if (link.alsoActiveFor?.some((prefix) => pathname.startsWith(prefix))) return true;
  return link.exact ? pathname === link.href : pathname.startsWith(link.href);
}

/** Desktop-only: nav link row (shared chrome — exported for consistency) */
export const desktopNavRailClass = "flex flex-wrap items-center gap-1";

export const desktopNavControlClass =
  "relative inline-flex h-9 shrink-0 items-center justify-center rounded-md px-3.5 text-sm font-medium text-muted-foreground transition-colors duration-200 ease-out motion-reduce:transition-none hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

/** Underline under the current page's link. */
export const desktopNavRouteActiveClass =
  "text-foreground after:absolute after:inset-x-2.5 after:bottom-0 after:h-0.5 after:rounded-full after:bg-primary 2xl:after:inset-x-3.5";

const desktopNavTriggerOpenClass =
  "data-[state=open]:bg-background/95 data-[state=open]:text-foreground data-[state=open]:shadow-sm data-[state=open]:ring-1 data-[state=open]:ring-primary/20 dark:data-[state=open]:bg-background/45 dark:data-[state=open]:ring-primary/30";

const desktopMegaLinkClass =
  "relative flex items-start gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors duration-200 ease-out motion-reduce:transition-none hover:bg-muted/50 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-popover";

const desktopMegaLinkActiveClass =
  "bg-primary/[0.08] text-foreground ring-1 ring-primary/15 dark:bg-primary/[0.12] dark:ring-primary/25";

const mobileSheetNavIdleClass =
  "text-foreground hover:bg-muted/55 motion-reduce:transition-none";

const mobileSheetNavActiveClass =
  "bg-primary/[0.08] text-foreground ring-1 ring-inset ring-primary/15 dark:bg-primary/[0.12] dark:ring-primary/25";

export function Navbar() {
  const pathname = usePathname();

  return (
    <nav aria-label="Main" className="flex items-center">
      {/* Shown from lg up: text-only until 2xl, then with icons. Mobile menu is MobileNavMenu. */}
      <div className="hidden lg:flex lg:items-center">
        <div className="flex items-center gap-0.5 2xl:gap-1">
          {NAV_LINKS.map((link) => {
            const active = isLinkActive(pathname, link);
            return (
              <Link
                key={link.href}
                href={link.href}
                prefetch={link.prefetch}
                className={cn(
                  desktopNavControlClass,
                  "px-2.5 2xl:px-3.5",
                  active && desktopNavRouteActiveClass
                )}
                aria-current={active ? "page" : undefined}
              >
                <link.Icon className="mr-2 hidden h-4 w-4 shrink-0 opacity-90 2xl:block" />
                {link.title}
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}

/** Primary call-to-action: a filled button instead of a nav link. */
export function DownloadCta({ className }: { className?: string }) {
  const pathname = usePathname();
  if (!ENABLE_DOWNLOAD_PAGE) return null;
  return (
    <DownloadButton
      size="sm"
      className={className}
      ariaCurrent={pathname === "/download" ? "page" : undefined}
    />
  );
}

function MobileNav({ onNavigate }: { onNavigate: () => void }) {
  const pathname = usePathname();

  const handleLinkClick = useCallback(() => {
    onNavigate();
  }, [onNavigate]);

  return (
    <div className="flex flex-col gap-1 pt-2 pb-4">
      <Link
        href="/"
        className={cn(
          "relative mx-2 flex min-h-[44px] items-center rounded-xl px-4 py-3 text-base font-medium transition-colors duration-200 ease-out motion-reduce:transition-none touch-manipulation focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:px-6",
          pathname === "/" ? mobileSheetNavActiveClass : mobileSheetNavIdleClass
        )}
        onClick={handleLinkClick}
        aria-current={pathname === "/" ? "page" : undefined}
      >
        <Home className="mr-3 h-5 w-5 shrink-0 text-foreground" />
        <span>Home</span>
      </Link>

      {NAV_LINKS.map((link) => {
        const isActive = isLinkActive(pathname, link);
        return (
          <Link
            key={link.href}
            href={link.href}
            prefetch={link.prefetch}
            className={cn(
              "relative mx-2 flex min-h-[44px] items-center rounded-xl px-4 py-3 text-base transition-colors duration-200 ease-out motion-reduce:transition-none touch-manipulation focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:px-6",
              isActive ? mobileSheetNavActiveClass : mobileSheetNavIdleClass
            )}
            onClick={handleLinkClick}
            aria-current={isActive ? "page" : undefined}
          >
            <link.Icon className="mr-3 h-5 w-5 shrink-0 text-foreground" />
            <span>{link.title}</span>
          </Link>
        );
      })}
    </div>
  );
}

/** Mobile-only hamburger + sheet menu. Rendered on the left in Header (Rumble-style layout). */
export function MobileNavMenu() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileNavOpen(false);
    };
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, []);

  return (
    <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="rounded-lg h-9 w-9 sm:h-10 sm:w-10 min-h-[44px] min-w-[44px] touch-manipulation"
        >
          {mobileNavOpen ? (
            <X className="w-5 h-5 sm:w-6 sm:h-6" />
          ) : (
            <Menu className="w-5 h-5 sm:w-6 sm:h-6" />
          )}
          <span className="sr-only">Toggle Menu</span>
        </Button>
      </SheetTrigger>
      <SheetContent
        side="left"
        className="flex w-[280px] flex-col border-r border-border/50 bg-background/95 p-0 backdrop-blur-md sm:w-[320px]"
        onInteractOutside={(e) => {
          e.preventDefault();
        }}
      >
        <SheetHeader className="relative border-b border-border/50 px-4 pb-3 pt-6 sm:px-6 sm:pt-8">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SheetDescription className="sr-only">
            Main navigation links for the site.
          </SheetDescription>
          <div className="flex min-h-[2.5rem] items-center pr-12 sm:pr-14">
            <Image
              src="/title-wordmark.webp"
              alt="Shadowrun"
              width={240}
              height={170}
              className="max-w-[200px] sm:max-w-[240px] h-8 w-auto object-contain object-left"
            />
          </div>
        </SheetHeader>
        <div className="overflow-y-auto flex-1">
          <MobileNav onNavigate={() => setMobileNavOpen(false)} />
        </div>
        {ENABLE_DOWNLOAD_PAGE ? (
          <div className="border-t border-border/50 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <DownloadButton
              label="Download launcher"
              className="w-full"
              onClick={() => setMobileNavOpen(false)}
            />
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
