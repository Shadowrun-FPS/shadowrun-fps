"use client";

import * as React from "react";

const useIsoLayoutEffect = typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

const NUMBER_PATTERN = /^([^\d-]*)(-?\d[\d,]*(?:\.\d+)?)(.*)$/s;

interface ParsedValue {
  prefix: string;
  number: number;
  decimals: number;
  grouped: boolean;
  suffix: string;
}

/** Split a formatted stat ("$4,274", "+706", "2.17", "38 games") around its first number. */
function parseValue(text: string): ParsedValue | null {
  const match = NUMBER_PATTERN.exec(text);
  if (!match) return null;
  const [, prefix, raw, suffix] = match;
  const number = Number(raw.replace(/,/g, ""));
  if (!Number.isFinite(number)) return null;
  const dot = raw.indexOf(".");
  return {
    prefix,
    number,
    decimals: dot === -1 ? 0 : raw.length - dot - 1,
    grouped: raw.includes(","),
    suffix,
  };
}

function formatParsed(parsed: ParsedValue, number: number): string {
  const fixed = Math.abs(number).toFixed(parsed.decimals);
  const [whole, fraction] = fixed.split(".");
  const body = parsed.grouped ? Number(whole).toLocaleString("en-US") : whole;
  const sign = number < 0 ? "-" : "";
  // A leading "+" in the prefix (e.g. "+706") stays; a "-" is part of the number itself.
  return `${parsed.prefix}${sign}${body}${fraction ? `.${fraction}` : ""}${parsed.suffix}`;
}

const easeOutExpo = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));

interface AnimatedNumberProps {
  /** Already-formatted value, e.g. formatElo(player.elo). */
  value: string;
  /**
   * "zero": count up from 0 the first time it appears.
   * "none": show the value immediately; only tween when it later changes.
   */
  initial?: "zero" | "none";
  duration?: number;
  className?: string;
}

/**
 * Counts a formatted number up (or between values) instead of swapping it.
 * Screen readers get the final value immediately; reduced-motion skips the tween.
 */
export function AnimatedNumber({
  value,
  initial = "zero",
  duration = 800,
  className,
}: AnimatedNumberProps) {
  const [display, setDisplay] = React.useState(value);
  const shownRef = React.useRef<number | null>(null);
  const firstRunRef = React.useRef(true);

  useIsoLayoutEffect(() => {
    const target = parseValue(value);
    const first = firstRunRef.current;
    firstRunRef.current = false;

    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (!target || reduced) {
      shownRef.current = target?.number ?? null;
      setDisplay(value);
      return;
    }

    const from = first
      ? initial === "zero"
        ? 0
        : target.number
      : (shownRef.current ?? target.number);

    if (from === target.number) {
      shownRef.current = target.number;
      setDisplay(value);
      return;
    }

    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const current = from + (target.number - from) * easeOutExpo(t);
      shownRef.current = current;
      setDisplay(t >= 1 ? value : formatParsed(target, current));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    setDisplay(formatParsed(target, from));
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, initial, duration]);

  return (
    // The hidden copy is absolutely positioned. Without a positioned parent it
    // escapes scrolling rows such as the highlight cards and widens the page.
    <span className="relative">
      <span className={className} aria-hidden="true">
        {display}
      </span>
      <span className="sr-only">{value}</span>
    </span>
  );
}
