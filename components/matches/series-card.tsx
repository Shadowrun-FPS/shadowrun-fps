"use client";

import { memo, useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { ChevronDown, Trophy } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { RANKED_TEAM_LABELS } from "@/lib/leaderboard-stats";
import { ladderLabel } from "@/lib/ranked-ladder";
import { formatMatchDateTime } from "@/lib/match-date";
import { loadSeriesDetail } from "@/lib/series-detail";
import { cn } from "@/lib/utils";
import type {
  RankedMatchGameSummary,
  RankedMatchSeries,
  RankedMatchSeriesSummary,
  RankedTeamId,
} from "@/types";

const loadGameTabs = () => import("./series-game-tabs").then((module) => module.SeriesGameTabs);

/** Holds roughly a scoreboard's height, so the page moves as little as possible. */
function ScoreboardPlaceholder({ rosterLabel = "4v4" }: { rosterLabel?: string }) {
  const seats = (Number.parseInt(rosterLabel, 10) || 4) * 2;
  return (
    <div
      className="animate-pulse rounded-md bg-muted/30"
      // A scoreboard is a fixed header plus one row per player.
      style={{ height: `${9.5 + seats * 2.55}rem` }}
      role="status"
      aria-label="Loading scoreboard"
    />
  );
}

const SeriesGameTabs = dynamic(loadGameTabs, { loading: () => <ScoreboardPlaceholder /> });

interface SeriesCardProps {
  series: RankedMatchSeriesSummary;
  /** Passed when the page already holds this series with its scoreboards. */
  fullSeries?: RankedMatchSeries;
  defaultExpanded?: boolean;
  initialGameId?: string | null;
  /** First card on the page. Its map is the largest image above the fold. */
  priority?: boolean;
  onSelectPlayer?: (playerId: string) => void;
  selectablePlayerIds?: ReadonlySet<string>;
}

function scoreText(team: RankedTeamId, value: number): string {
  return `${RANKED_TEAM_LABELS[team]} ${value}`;
}

function MapThumb({
  game,
  priority = false,
}: {
  game: RankedMatchGameSummary;
  priority?: boolean;
}) {
  if (!game.mapImage) {
    return (
      <div
        className="h-16 w-24 rounded border border-border bg-muted/40"
        aria-hidden="true"
      />
    );
  }

  return (
    <div className="relative h-16 w-24 overflow-hidden rounded border border-border bg-black">
      <Image
        src={game.mapImage}
        alt={game.mapName}
        fill
        sizes="96px"
        priority={priority}
        {...(priority ? { loading: "eager" as const } : { loading: "lazy" as const })}
        className="origin-[68%_42%] scale-[1.7] object-cover object-[68%_42%]"
      />
    </div>
  );
}

/** One ranked match, or a best-of-three series when the export groups games. */
export const SeriesCard = memo(function SeriesCard({
  series,
  fullSeries,
  defaultExpanded = false,
  initialGameId = null,
  priority = false,
  onSelectPlayer,
  selectablePlayerIds,
}: SeriesCardProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  // Mount the details on first open and keep them, so closing can animate.
  const [hasOpened, setHasOpened] = useState(defaultExpanded);
  const [loaded, setLoaded] = useState<RankedMatchSeries | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const details = fullSeries ?? loaded;
  const cardRef = useRef<HTMLDivElement>(null);
  const didScroll = useRef(false);
  const toggleExpanded = useCallback(
    () => {
      setHasOpened(true);
      setIsExpanded((current) => !current);
    },
    [],
  );
  const detailsId = `series-details-${series.id}`;
  const isSeries = series.format === "bo3";
  const leadGame = series.games[0];
  const ladderName = ladderLabel(series.ladder);
  const sizeLabel =
    ladderName.toLowerCase() === series.rosterLabel.toLowerCase()
      ? series.rosterLabel
      : `${ladderName} · ${series.rosterLabel}`;
  const lineageScore = isSeries
    ? series.seriesScore[1]
    : (leadGame?.score[1] ?? 0);
  const rnaScore = isSeries ? series.seriesScore[0] : (leadGame?.score[0] ?? 0);

  useEffect(() => {
    if (defaultExpanded) {
      setHasOpened(true);
      setIsExpanded(true);
    }
  }, [defaultExpanded]);

  useEffect(() => {
    if (!hasOpened || fullSeries || loadFailed) return;
    let cancelled = false;
    // The scoreboard code is fetched alongside its data, not after it.
    Promise.all([loadSeriesDetail(series.id, series.games.length), loadGameTabs()])
      .then(([result]) => {
        if (!cancelled) setLoaded(result);
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [fullSeries, hasOpened, loadFailed, series.games.length, series.id]);

  useEffect(() => {
    if (!defaultExpanded || didScroll.current) return;
    didScroll.current = true;
    cardRef.current?.scrollIntoView({ block: "center" });
  }, [defaultExpanded]);

  return (
    <Card ref={cardRef} id={`match-${series.id}`} className="overflow-hidden">
      <button
        type="button"
        onClick={toggleExpanded}
        aria-expanded={isExpanded}
        aria-controls={detailsId}
        className="flex w-full flex-col gap-3 p-4 text-left transition-colors hover:bg-secondary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            <span>{formatMatchDateTime(series.playedAt)}</span>
            {[
              sizeLabel,
              isSeries ? "Best of 3" : (leadGame?.mode ?? "Ranked"),
              !isSeries && leadGame?.rankedNumber ? `#${leadGame.rankedNumber}` : null,
            ].map((chip) =>
              chip ? (
                <span key={chip} className="rounded bg-muted/60 px-1.5 py-0.5 font-medium">
                  {chip}
                </span>
              ) : null,
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-lg font-semibold">
            <span className="text-team-red">{scoreText(1, lineageScore)}</span>
            <span className="text-muted-foreground">–</span>
            <span className="text-team-blue">{scoreText(0, rnaScore)}</span>
            {series.winner != null ? (
              <Badge variant="secondary" className="gap-1">
                <Trophy className="h-3 w-3" aria-hidden="true" />
                {RANKED_TEAM_LABELS[series.winner]} won
              </Badge>
            ) : (
              <Badge variant="secondary">Tied</Badge>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 sm:justify-end">
          <div className="flex gap-2" aria-label="Maps played">
            {series.games.map((game, gameIndex) => (
              <div key={game.id} className="text-center">
                <MapThumb game={game} priority={priority && gameIndex === 0} />
                <span className="mt-0.5 block w-24 truncate text-[10px] text-muted-foreground">
                  {game.mapName}
                </span>
              </div>
            ))}
          </div>
          <ChevronDown
            className={cn(
              "h-5 w-5 shrink-0 text-muted-foreground transition-transform duration-300",
              isExpanded && "rotate-180",
            )}
            aria-hidden="true"
          />
        </div>
      </button>

      {/* grid-rows 0fr -> 1fr animates to the content's real height, and CSS
          transitions reverse cleanly if the card is toggled mid-animation. */}
      <div
        id={detailsId}
        className={cn(
          "grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
          isExpanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div
          className={cn(
            "min-h-0 overflow-hidden transition-[visibility] duration-300",
            isExpanded ? "visible" : "invisible",
          )}
        >
          {hasOpened ? (
            <div className="border-t border-border p-3 sm:p-4">
              {details ? (
                <SeriesGameTabs
                  series={details}
                  initialGameId={initialGameId}
                  onSelectPlayer={onSelectPlayer}
                  selectablePlayerIds={selectablePlayerIds}
                />
              ) : loadFailed ? (
                <div className="flex flex-col items-center gap-2 py-6 text-sm text-muted-foreground">
                  <p>This scoreboard could not be loaded.</p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setLoadFailed(false)}
                  >
                    Try again
                  </Button>
                </div>
              ) : (
                <ScoreboardPlaceholder rosterLabel={series.rosterLabel} />
              )}
            </div>
          ) : null}
        </div>
      </div>
    </Card>
  );
});
