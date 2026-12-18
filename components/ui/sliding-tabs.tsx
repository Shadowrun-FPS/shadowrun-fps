"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

export interface SlidingTabOption<T extends string> {
  id: T;
  label: React.ReactNode;
}

interface SlidingTabsProps<T extends string> {
  options: readonly SlidingTabOption<T>[];
  value: T;
  onChange: (id: T) => void;
  "aria-label": string;
  className?: string;
}

/**
 * Pill-style tab list whose highlight slides between options instead of
 * swapping instantly. The indicator is measured from the selected button, so
 * it also follows wrapped rows and resizes.
 */
export function SlidingTabs<T extends string>({
  options,
  value,
  onChange,
  className,
  "aria-label": ariaLabel,
}: SlidingTabsProps<T>) {
  const listRef = React.useRef<HTMLDivElement>(null);
  const [box, setBox] = React.useState<{
    x: number;
    y: number;
    w: number;
    h: number;
  } | null>(null);
  // Skip the transition on the first measurement so the pill doesn't fly in.
  const [animate, setAnimate] = React.useState(false);

  const measure = React.useCallback(() => {
    const list = listRef.current;
    const el = list?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!el) return;
    setBox({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight });
  }, []);

  React.useLayoutEffect(() => {
    measure();
  }, [measure, value, options]);

  React.useEffect(() => {
    const list = listRef.current;
    if (!list || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(list);
    return () => ro.disconnect();
  }, [measure]);

  React.useEffect(() => {
    if (box && !animate) {
      const id = requestAnimationFrame(() => setAnimate(true));
      return () => cancelAnimationFrame(id);
    }
  }, [box, animate]);

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        "relative w-fit max-w-full flex-wrap gap-0.5 rounded-xl border border-border/80 bg-background/80 p-0.5",
        className,
      )}
    >
      {box && (
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute left-0 top-0 rounded-[0.65rem] bg-primary",
            animate && "sliding-tabs-pill",
          )}
          style={{
            width: box.w,
            height: box.h,
            transform: `translate(${box.x}px, ${box.y}px)`,
          }}
        />
      )}
      {options.map((option) => {
        const selected = option.id === value;
        return (
          <button
            key={option.id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(option.id)}
            className={cn(
              "relative z-10 h-8 rounded-[0.65rem] px-3 text-sm font-medium transition-colors duration-200 active:scale-95",
              selected
                ? "text-primary-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
