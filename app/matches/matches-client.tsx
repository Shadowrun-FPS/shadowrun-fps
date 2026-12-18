"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";

import { MatchesBrowser } from "@/components/matches/matches-browser";
import { MatchListSkeleton } from "@/components/ui/page-skeletons";
import { summarizeMatches } from "@/lib/match-list";
import { safeLog } from "@/lib/security";
import type {
  LeaderboardPayload,
  RankedMatchesPayload,
  RankedMatchListPayload,
  RankedMatchSeries,
} from "@/types";

interface MatchesClientProps {
  initialData: RankedMatchListPayload | null;
  initialLeaderboard: LeaderboardPayload | null;
}

async function fetchMatches(): Promise<RankedMatchesPayload> {
  const response = await fetch("/api/matches", { cache: "no-store" });
  if (!response.ok) {
    throw new Error("Failed to fetch matches");
  }
  return response.json() as Promise<RankedMatchesPayload>;
}

async function fetchLeaderboard(): Promise<LeaderboardPayload> {
  const response = await fetch("/api/leaderboard", { cache: "no-store" });
  if (!response.ok) {
    throw new Error("Failed to fetch leaderboard");
  }
  return response.json() as Promise<LeaderboardPayload>;
}

export default function MatchesClient({
  initialData,
  initialLeaderboard,
}: MatchesClientProps) {
  // Only fade content in when it replaces a skeleton, not on server-rendered loads.
  const cameFromSkeleton = useRef(initialData === null);
  const [data, setData] = useState<RankedMatchListPayload | null>(initialData);
  // Filled when the browser has fetched every match itself, so that opening a
  // card does not fetch it again, or show an older copy than the list.
  const [fullSeries, setFullSeries] = useState<ReadonlyMap<string, RankedMatchSeries>>(
    () => new Map(),
  );

  const applyMatches = useCallback((payload: RankedMatchesPayload) => {
    setData(summarizeMatches(payload));
    setFullSeries(new Map(payload.series.map((series) => [series.id, series])));
  }, []);
  const [leaderboard, setLeaderboard] = useState<LeaderboardPayload | null>(
    initialLeaderboard,
  );
  const [hasError, setHasError] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // The page ships players without match history. It is fetched the first time
  // a player sheet needs it.
  const [history, setHistory] = useState<LeaderboardPayload | null>(null);
  const [historyFailed, setHistoryFailed] = useState(false);
  const historyRequested = useRef(false);

  const loadHistory = useCallback(() => {
    if (historyRequested.current) return;
    historyRequested.current = true;
    setHistoryFailed(false);
    fetchLeaderboard()
      .then(setHistory)
      .catch((error) => {
        safeLog.error("Match history failed to load:", error);
        historyRequested.current = false;
        setHistoryFailed(true);
      });
  }, []);

  useEffect(() => {
    if (initialData !== null) return;

    let isCancelled = false;
    fetchMatches()
      .then((payload) => {
        if (!isCancelled) {
          applyMatches(payload);
          setHasError(false);
        }
      })
      .catch((error) => {
        safeLog.error("Matches client fallback failed:", error);
        if (!isCancelled) setHasError(true);
      });

    return () => {
      isCancelled = true;
    };
  }, [applyMatches, initialData]);

  const refresh = useCallback(() => {
    setIsRefreshing(true);
    Promise.all([
      fetchMatches(),
      fetchLeaderboard().catch((error) => {
        safeLog.error("Leaderboard refresh failed:", error);
        return null;
      }),
    ])
      .then(([payload, roster]) => {
        applyMatches(payload);
        if (roster) {
          setLeaderboard(roster);
          setHistory(roster);
          historyRequested.current = true;
          setHistoryFailed(false);
        }
        setHasError(false);
      })
      .catch((error) => {
        safeLog.error("Matches refresh failed:", error);
        setHasError(true);
      })
      .finally(() => {
        setIsRefreshing(false);
      });
  }, [applyMatches]);

  if (!data) {
    if (hasError) {
      return (
        <div className="rounded-xl border border-dashed border-border px-4 py-12 text-center text-sm text-muted-foreground">
          <p>Ranked matches are temporarily unavailable. Try again in a minute.</p>
          <button
            type="button"
            onClick={refresh}
            className="mt-3 text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            Retry
          </button>
        </div>
      );
    }

    return <MatchListSkeleton />;
  }

  return (
    <div className={cameFromSkeleton.current ? "animate-in fade-in duration-300" : undefined}>
    <Suspense fallback={<MatchListSkeleton />}>
      <MatchesBrowser
        seriesList={data.series}
        fullSeries={fullSeries}
        updatedAt={data.updatedAt}
        leaderboard={leaderboard}
        history={history}
        historyFailed={historyFailed}
        onNeedHistory={loadHistory}
        onRefresh={refresh}
        isRefreshing={isRefreshing}
      />
    </Suspense>
    </div>
  );
}
