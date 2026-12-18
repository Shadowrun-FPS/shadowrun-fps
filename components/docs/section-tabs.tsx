"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

interface SectionTabsProps {
  /** Each `id` is a section on the page. */
  items: readonly { id: string; label: string }[];
}

/** How far below the top of the screen a section counts as the one being read. */
const READING_LINE = 160;

/** Phone-only links to the page's sections. They stay under the header and mark where you are. */
export function SectionTabs({ items }: SectionTabsProps) {
  const [activeId, setActiveId] = useState(items[0]?.id);
  const listRef = useRef<HTMLUListElement>(null);
  // A tapped tab stays marked until the reader moves again. The last sections are
  // too short to reach the top of the screen, so their position can't say it.
  const tappedId = useRef<string>();

  useEffect(() => {
    const update = () => {
      if (tappedId.current) return;
      const page = document.documentElement;
      if (window.scrollY + window.innerHeight >= page.scrollHeight - 8) {
        setActiveId(items[items.length - 1]?.id);
        return;
      }
      const passed = items.filter((item) => {
        const section = document.getElementById(item.id);
        return section && section.getBoundingClientRect().top <= READING_LINE;
      });
      setActiveId((passed[passed.length - 1] ?? items[0])?.id);
    };

    const release = () => {
      tappedId.current = undefined;
    };
    const releaseOn = ["pointerdown", "wheel", "keydown"] as const;

    update();
    window.addEventListener("scroll", update, { passive: true });
    releaseOn.forEach((type) => window.addEventListener(type, release, { passive: true }));
    return () => {
      window.removeEventListener("scroll", update);
      releaseOn.forEach((type) => window.removeEventListener(type, release));
    };
  }, [items]);

  // Keep the current tab in view when the row is wider than the screen.
  useEffect(() => {
    const list = listRef.current;
    const tab = list?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!list || !tab) return;
    list.scrollTo({ left: tab.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2 });
  }, [activeId]);

  return (
    <nav
      aria-label="Page sections"
      className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-30 -mx-3 mb-4 border-b border-border/50 bg-background/95 backdrop-blur sm:top-[calc(4rem+env(safe-area-inset-top))] md:hidden"
    >
      <ul ref={listRef} className="relative flex gap-1 overflow-x-auto px-3 py-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {items.map((item) => (
          <li key={item.id} className="shrink-0">
            <a
              href={`#${item.id}`}
              aria-current={activeId === item.id ? "true" : undefined}
              onClick={() => {
                tappedId.current = item.id;
                setActiveId(item.id);
              }}
              className={cn(
                "flex min-h-[2.75rem] items-center rounded-lg px-3 text-sm font-medium transition-colors motion-reduce:transition-none",
                activeId === item.id
                  ? "bg-primary/15 text-primary"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {item.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
