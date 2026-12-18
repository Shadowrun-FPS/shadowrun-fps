"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const HOLD_MS = 1200;

const HOLD_KEYS = ["Enter", " "];

type HoldButtonProps = Pick<ButtonProps, "variant" | "size" | "disabled" | "className"> & {
  /** Runs once the button has been held for `HOLD_MS`. */
  onConfirm: () => void;
  /**
   * Runs for a click that had no press behind it, as screen readers and voice
   * control send. They cannot hold, so ask them another way.
   */
  onFallback: () => void;
  children: ReactNode;
};

/** A button for what cannot be undone: it fills while held, and letting go cancels. */
export function HoldButton({
  onConfirm,
  onFallback,
  disabled,
  className,
  children,
  ...props
}: HoldButtonProps) {
  const [isHolding, setIsHolding] = useState(false);
  const [wasReleasedEarly, setWasReleasedEarly] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  const start = () => {
    if (disabled) return;
    clearTimeout(timer.current);
    setWasReleasedEarly(false);
    setIsHolding(true);
    timer.current = setTimeout(() => {
      setIsHolding(false);
      onConfirm();
    }, HOLD_MS);
  };

  const cancel = () => {
    clearTimeout(timer.current);
    setIsHolding(false);
  };

  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <Button
      {...props}
      type="button"
      disabled={disabled}
      className={cn(
        "relative touch-manipulation select-none overflow-hidden [-webkit-touch-callout:none]",
        className
      )}
      onPointerDown={(event) => event.button === 0 && start()}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onBlur={cancel}
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        if (!HOLD_KEYS.includes(event.key)) return;
        event.preventDefault();
        if (!event.repeat) start();
      }}
      onKeyUp={(event) => {
        if (!HOLD_KEYS.includes(event.key)) return;
        event.preventDefault();
        cancel();
      }}
      onClick={(event) => {
        // A real press reports how many times it was clicked; a synthetic one reports 0.
        if (event.detail === 0) onFallback();
        else setWasReleasedEarly(true);
      }}
    >
      <span
        aria-hidden="true"
        className={cn(
          "absolute inset-0 origin-left bg-red-500/25 transition-transform ease-linear",
          isHolding ? "scale-x-100" : "scale-x-0"
        )}
        style={{ transitionDuration: isHolding ? `${HOLD_MS}ms` : "150ms" }}
      />
      <span className="relative inline-flex items-center gap-2" aria-live="polite">
        {wasReleasedEarly && !isHolding ? "Keep holding" : children}
      </span>
    </Button>
  );
}
