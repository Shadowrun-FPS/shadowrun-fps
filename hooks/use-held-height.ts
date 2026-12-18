"use client";

import * as React from "react";

const useIsoLayoutEffect = typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

/**
 * Keeps the page from jumping while a keyed block inside `ref` is swapped out.
 * Safari can measure the page after the old block leaves and before the new one
 * arrives, find it too short for the scroll position, and jump up.
 *
 * Call `hold` before the state change that swaps the block. The height is let go
 * once `change` has rendered.
 */
export function useHeldHeight<T extends HTMLElement>(change: unknown) {
  const ref = React.useRef<T>(null);

  const hold = React.useCallback(() => {
    const element = ref.current;
    if (element) element.style.minHeight = `${element.offsetHeight}px`;
  }, []);

  useIsoLayoutEffect(() => {
    if (ref.current) ref.current.style.minHeight = "";
  }, [change]);

  return { ref, hold };
}
