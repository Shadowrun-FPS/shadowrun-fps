"use client";

import * as React from "react";
import { Check, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { IconSwap } from "@/components/ui/icon-swap";
import { cn } from "@/lib/utils";

/** Keep the spinner up long enough to be noticed even when the fetch is instant. */
const MIN_SPIN_MS = 600;
const DONE_MS = 1400;

interface RefreshButtonProps {
  onRefresh: () => void;
  isRefreshing: boolean;
  /** Visible label; omit for an icon-only button (pass `ariaLabel`). */
  label?: string;
  ariaLabel?: string;
  className?: string;
}

type Phase = "idle" | "spinning" | "done";

/**
 * Refresh button with visible progress: the icon spins while loading, then
 * morphs into a check for a moment before settling back.
 */
export function RefreshButton({
  onRefresh,
  isRefreshing,
  label,
  ariaLabel,
  className,
}: RefreshButtonProps) {
  const [phase, setPhase] = React.useState<Phase>("idle");
  const startedAt = React.useRef(0);

  React.useEffect(() => {
    if (isRefreshing) {
      startedAt.current = Date.now();
      setPhase("spinning");
      return;
    }
    if (startedAt.current === 0) return;

    const wait = Math.max(0, MIN_SPIN_MS - (Date.now() - startedAt.current));
    let resetTimer: ReturnType<typeof setTimeout> | undefined;
    const doneTimer = setTimeout(() => {
      startedAt.current = 0;
      setPhase("done");
      resetTimer = setTimeout(() => setPhase("idle"), DONE_MS);
    }, wait);
    return () => {
      clearTimeout(doneTimer);
      if (resetTimer) clearTimeout(resetTimer);
    };
  }, [isRefreshing]);

  return (
    <Button
      type="button"
      variant="outline"
      size={label ? "sm" : "default"}
      onClick={onRefresh}
      disabled={isRefreshing || phase === "spinning"}
      aria-label={ariaLabel}
      className={cn(!label && "shrink-0 px-3", className)}
    >
      <IconSwap
        size={14}
        swapped={phase === "done"}
        icon={
          <RefreshCw
            size={12}
            style={{ width: 12, height: 12 }}
            className={cn(phase === "spinning" && "animate-spin motion-reduce:animate-none")}
          />
        }
        swappedIcon={<Check size={14} style={{ width: 14, height: 14 }} className="text-primary" />}
      />
      {label}
      <span className="sr-only" role="status">
        {phase === "done" ? "Refreshed" : ""}
      </span>
    </Button>
  );
}
