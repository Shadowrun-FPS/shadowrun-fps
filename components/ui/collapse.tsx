import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Animates open and closed by growing a grid row from 0fr to 1fr, so the height
 * follows the real content and a toggle mid-animation reverses cleanly.
 * Closed content is `invisible`, which also keeps it out of the tab order.
 */
export function Collapse({
  open,
  id,
  className,
  children,
}: {
  open: boolean;
  id?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      id={id}
      className={cn(
        "grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
        open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        className,
      )}
    >
      <div
        className={cn(
          "min-h-0 overflow-hidden transition-[visibility] duration-300",
          open ? "visible" : "invisible",
        )}
      >
        {children}
      </div>
    </div>
  );
}
