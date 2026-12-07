"use client";

import { useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DEFAULT_ROSTER_LABEL,
  ladderForRoster,
  resolveRosterLabel,
} from "@/lib/roster-size";
import { cn } from "@/lib/utils";
import type { RankedLadderId } from "@/types";

export function useRosterSelection(
  labels: readonly string[],
  focusLabel?: string | null,
  options?: { defaultLabel?: string },
): {
  roster: string | null;
  setRoster: (next: string) => void;
  ladder: RankedLadderId;
} {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const defaultLabel = options?.defaultLabel ?? DEFAULT_ROSTER_LABEL;
  const roster = resolveRosterLabel(labels, searchParams.get("roster"), {
    focusLabel,
    ladder: searchParams.get("ladder"),
    defaultLabel,
  });

  const setRoster = useCallback(
    (next: string) => {
      const params = new URLSearchParams(searchParams.toString());
      params.delete("ladder");
      params.delete("match");
      if (next === DEFAULT_ROSTER_LABEL) params.delete("roster");
      else params.set("roster", next);
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  return {
    roster,
    setRoster,
    ladder: ladderForRoster(roster ?? defaultLabel),
  };
}

export function RosterSizeSwitch({
  labels,
  value,
  onChange,
}: {
  labels: readonly string[];
  value: string | null;
  onChange: (label: string) => void;
}) {
  if (labels.length === 0 || value == null) return null;

  return (
    <>
      <div className="sm:hidden">
        <Select value={value} onValueChange={onChange}>
          <SelectTrigger aria-label="Team size" className="h-9 w-[6.5rem]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {labels.map((label) => (
              <SelectItem key={label} value={label}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div
        className="hidden w-fit max-w-full flex-wrap gap-0.5 rounded-xl border border-border/80 bg-background/80 p-0.5 sm:flex"
        role="tablist"
        aria-label="Team size"
      >
        {labels.map((label) => {
          const selected = label === value;
          return (
            <button
              key={label}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => onChange(label)}
              className={cn(
                "h-8 rounded-[0.65rem] px-3 text-sm font-medium",
                selected
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {label}
            </button>
          );
        })}
      </div>
    </>
  );
}
