"use client";

import * as React from "react";

const useIsoLayoutEffect = typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

/**
 * FLIP reordering: when `order` changes, every descendant with `data-flip-id`
 * slides from its previous position to its new one instead of jumping.
 *
 * Elements that are hidden (display: none, e.g. the mobile list on desktop) are
 * skipped, and an interrupted animation is cancelled and restarted from the
 * element's new layout position. Reduced-motion users get no animation.
 */
export function useFlipList<T extends HTMLElement>(order: string, duration = 320) {
  const ref = React.useRef<T>(null);
  const previous = React.useRef<Map<string, number>>(new Map());

  useIsoLayoutEffect(() => {
    const container = ref.current;
    if (!container) return;

    const elements = Array.from(container.querySelectorAll<HTMLElement>("[data-flip-id]"));
    const next = new Map<string, number>();
    // Page-relative tops, so scrolling between renders doesn't fake a move.
    const scrollY = window.scrollY;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Measure natural layout, not mid-flight positions.
    for (const el of elements) el.getAnimations().forEach((animation) => animation.cancel());

    for (const el of elements) {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) continue;
      const id = `${el.tagName}:${el.dataset.flipId}`;
      const top = rect.top + scrollY;
      next.set(id, top);

      const before = previous.current.get(id);
      if (before === undefined || reduced || typeof el.animate !== "function") continue;

      const dy = before - top;
      if (Math.abs(dy) < 1) continue;

      el.animate(
        [{ transform: `translateY(${dy}px)` }, { transform: "translateY(0)" }],
        { duration, easing: "cubic-bezier(0.32, 0.72, 0, 1)" },
      );
    }

    previous.current = next;
  }, [order, duration]);

  return ref;
}
