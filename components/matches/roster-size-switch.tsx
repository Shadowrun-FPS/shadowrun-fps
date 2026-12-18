"use client";

import { useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { SlidingTabs } from "@/components/ui/sliding-tabs";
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
      <SlidingTabs
        className="hidden sm:flex"
        aria-label="Team size"
        options={labels.map((label) => ({ id: label, label }))}
        value={value}
        onChange={onChange}
      />
    </>
  );
}
