import * as React from "react";

import { cn } from "@/lib/utils";

interface IconSwapProps {
  /** Icon shown while `swapped` is false. */
  icon: React.ReactNode;
  /** Icon shown while `swapped` is true. */
  swappedIcon: React.ReactNode;
  swapped: boolean;
  /** Box size in px; both icons are centered inside it. */
  size?: number;
  className?: string;
}

/**
 * Morphs between two icons: the outgoing one scales/rotates away while the
 * incoming one scales in. Pure CSS, so it reverses cleanly if toggled mid-way.
 */
export function IconSwap({ icon, swappedIcon, swapped, size = 16, className }: IconSwapProps) {
  const layer =
    "absolute inset-0 flex items-center justify-center transition-[opacity,transform] duration-200 ease-out motion-reduce:transition-none";
  return (
    <span
      aria-hidden="true"
      className={cn("relative inline-block shrink-0", className)}
      style={{ width: size, height: size }}
    >
      <span className={cn(layer, swapped ? "scale-50 -rotate-90 opacity-0" : "scale-100 rotate-0 opacity-100")}>
        {icon}
      </span>
      <span className={cn(layer, swapped ? "scale-100 rotate-0 opacity-100" : "scale-50 rotate-90 opacity-0")}>
        {swappedIcon}
      </span>
    </span>
  );
}
