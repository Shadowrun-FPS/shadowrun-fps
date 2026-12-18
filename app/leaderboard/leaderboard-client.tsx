"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { LeaderboardBrowser } from "@/components/leaderboard/leaderboard-browser";
import { LeaderboardSkeleton } from "@/components/ui/page-skeletons";
import type { LeaderboardSummary } from "@/lib/leaderboard-summary";
import { safeLog } from "@/lib/security";
import type { LeaderboardPayload } from "@/types";

interface LeaderboardClientProps {
  /** Without match history when it comes with `initialSummary`. */
  initialData: LeaderboardPayload | null;
  initialSummary: LeaderboardSummary | null;
}

async function fetchLeaderboard(): Promise<LeaderboardPayload> {
  const response = await fetch("/api/leaderboard", { cache: "no-store" });
  if (!response.ok) {
    throw new Error("Failed to fetch leaderboard");
  }
  return response.json() as Promise<LeaderboardPayload>;
}

export default function LeaderboardClient({
  initialData,
  initialSummary,
}: LeaderboardClientProps) {
  // Only fade content in when it replaces a skeleton, not on server-rendered loads.
  const cameFromSkeleton = useRef(initialData === null);
  const [data, setData] = useState<LeaderboardPayload | null>(initialData);
  const [hasError, setHasError] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  // Set while `data` has no match history.
  const [summary, setSummary] = useState<LeaderboardSummary | null>(initialSummary);
  const [historyFailed, setHistoryFailed] = useState(false);
  const historyRequested = useRef(false);

  /** A payload from the API has everything, so the summary is no longer needed. */
  const applyPayload = useCallback((payload: LeaderboardPayload) => {
    setData(payload);
    setSummary(null);
    setHasError(false);
  }, []);

  const loadHistory = useCallback(() => {
    if (historyRequested.current) return;
    historyRequested.current = true;
    setHistoryFailed(false);
    fetchLeaderboard()
      .then(applyPayload)
      .catch((error) => {
        safeLog.error("Match history failed to load:", error);
        historyRequested.current = false;
        setHistoryFailed(true);
      });
  }, [applyPayload]);

  useEffect(() => {
    if (initialData !== null) return;

    let isCancelled = false;
    fetchLeaderboard()
      .then((payload) => {
        if (!isCancelled) applyPayload(payload);
      })
      .catch((error) => {
        safeLog.error("Leaderboard client fallback failed:", error);
        if (!isCancelled) setHasError(true);
      });

    return () => {
      isCancelled = true;
    };
  }, [applyPayload, initialData]);

  const refresh = useCallback(() => {
    setIsRefreshing(true);
    fetchLeaderboard()
      .then(applyPayload)
      .catch((error) => {
        safeLog.error("Leaderboard refresh failed:", error);
      })
      .finally(() => {
        setIsRefreshing(false);
      });
  }, [applyPayload]);

  if (!data) {
    if (hasError) {
      return (
        <div className="rounded-xl border border-dashed border-border px-4 py-12 text-center text-sm text-muted-foreground">
          Ranked standings are temporarily unavailable. Try again in a minute.
        </div>
      );
    }

    return <LeaderboardSkeleton />;
  }

  return (
    <div className={cameFromSkeleton.current ? "animate-in fade-in duration-300" : undefined}>
      <LeaderboardBrowser
        data={data}
        summary={summary}
        historyFailed={historyFailed}
        onNeedHistory={loadHistory}
        onRefresh={refresh}
        isRefreshing={isRefreshing}
      />
    </div>
  );
}
