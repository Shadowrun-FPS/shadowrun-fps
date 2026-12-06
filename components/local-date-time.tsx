"use client";

import { useEffect, useState } from "react";

import {
  formatLocalDateTime,
  formatLocalWhen,
  localNumericDatePattern,
  localTimeZoneName,
} from "@/lib/match-date";
import { cn } from "@/lib/utils";

interface LocalDateTimeProps {
  iso: string;
  className?: string;
}

/** Renders a timestamp in the visitor's local timezone after mount. */
export function LocalDateTime({ iso, className }: LocalDateTimeProps) {
  const [label, setLabel] = useState<string | null>(null);

  useEffect(() => {
    setLabel(formatLocalDateTime(iso));
  }, [iso]);

  return (
    <time dateTime={iso} className={className} suppressHydrationWarning>
      {label ?? "…"}
    </time>
  );
}

/** Compact on small screens, longer on md+. Uses the browser locale after mount. */
export function LocalWhen({ iso, className }: { iso: string; className?: string }) {
  const [compact, setCompact] = useState<string | null>(null);
  const [full, setFull] = useState<string | null>(null);

  useEffect(() => {
    setCompact(formatLocalWhen(iso, "compact"));
    setFull(formatLocalWhen(iso, "full"));
  }, [iso]);

  return (
    <time dateTime={iso} className={className} suppressHydrationWarning>
      <span className="md:hidden">{compact ?? "…"}</span>
      <span className="hidden md:inline">{full ?? "…"}</span>
    </time>
  );
}

export function LocalTimeZoneLabel({ className }: { className?: string }) {
  const [label, setLabel] = useState<string | null>(null);

  useEffect(() => {
    setLabel(localTimeZoneName());
  }, []);

  if (!label) return null;
  return <span className={cn(className)}>{label}</span>;
}

/** Date-order hint for a When column, e.g. "MM/DD/YYYY · PST". */
export function LocalWhenHint({ className }: { className?: string }) {
  const [label, setLabel] = useState<string | null>(null);

  useEffect(() => {
    const pattern = localNumericDatePattern();
    const zone = localTimeZoneName();
    setLabel(zone ? `${pattern} · ${zone}` : pattern);
  }, []);

  if (!label) return null;
  return <span className={cn(className)}>{label}</span>;
}
