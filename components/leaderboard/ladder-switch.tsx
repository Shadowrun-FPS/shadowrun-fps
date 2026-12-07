"use client";

import { createContext, useMemo, useCallback, useContext } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { parseRankedLadder } from "@/lib/ranked-ladder";
import { DEFAULT_ROSTER_LABEL } from "@/lib/roster-size";
import { cn } from "@/lib/utils";
import type { RankedLadderId } from "@/types";

interface RankedScopeValue {
  ladder: RankedLadderId;
  roster: string;
}

const RankedLadderContext = createContext<RankedScopeValue>({
  ladder: "team",
  roster: DEFAULT_ROSTER_LABEL,
});

export function RankedLadderScope({
  ladder,
  roster,
  children,
}: {
  ladder: RankedLadderId;
  roster?: string;
  children: React.ReactNode;
}) {
  const value = useMemo<RankedScopeValue>(
    () => ({
      ladder,
      roster: roster ?? (ladder === "2v2" ? "2v2" : DEFAULT_ROSTER_LABEL),
    }),
    [ladder, roster],
  );
  return <RankedLadderContext.Provider value={value}>{children}</RankedLadderContext.Provider>;
}

export function useLadderId(): RankedLadderId {
  return useContext(RankedLadderContext).ladder;
}

export function useRosterLabel(): string {
  return useContext(RankedLadderContext).roster;
}

export function useRankedLadder(): [RankedLadderId, (next: RankedLadderId) => void] {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const ladder = parseRankedLadder(searchParams.get("ladder"));

  const setLadder = useCallback(
    (next: RankedLadderId) => {
      const params = new URLSearchParams(searchParams.toString());
      if (next === "team") params.delete("ladder");
      else params.set("ladder", next);
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  return [ladder, setLadder];
}

const OPTIONS: { id: RankedLadderId; label: string }[] = [
  { id: "team", label: "Team" },
  { id: "2v2", label: "2v2" },
];

export function LadderSwitch({
  ladder,
  onChange,
}: {
  ladder: RankedLadderId;
  onChange: (ladder: RankedLadderId) => void;
}) {
  return (
    <div
      className="inline-flex rounded-xl border border-border/80 bg-background/80 p-0.5"
      role="tablist"
      aria-label="Ladder"
    >
      {OPTIONS.map((option) => {
        const selected = ladder === option.id;
        return (
          <button
            key={option.id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(option.id)}
            className={cn(
              "h-8 rounded-[0.65rem] px-3 text-sm font-medium",
              selected
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
