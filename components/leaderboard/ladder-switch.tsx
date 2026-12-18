"use client";

import { createContext, useMemo, useCallback, useContext } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { parseRankedLadder } from "@/lib/ranked-ladder";
import { DEFAULT_ROSTER_LABEL } from "@/lib/roster-size";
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
