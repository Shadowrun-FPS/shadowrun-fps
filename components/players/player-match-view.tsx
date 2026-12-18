"use client";

import { memo, useEffect, useState } from "react";
import dynamic from "next/dynamic";

import { EloChange } from "@/components/leaderboard/elo-change";
import { MatchResults } from "@/components/leaderboard/match-results";
import { MapBanner } from "@/components/matches/map-banner";
import { ScoreboardPlaceholder } from "@/components/matches/scoreboard-placeholder";
import { Button } from "@/components/ui/button";
import { didPlayerWin } from "@/lib/leaderboard-stats";
import { resolveRankedMap } from "@/lib/match-maps";
import { loadSeriesDetail } from "@/lib/series-detail";
import type { LeaderboardMatch, LeaderboardPlayer, RankedMatchSeries } from "@/types";

const loadGameTabs = () =>
  import("@/components/matches/series-game-tabs").then((module) => module.SeriesGameTabs);

const SeriesGameTabs = dynamic(loadGameTabs, { loading: () => <ScoreboardPlaceholder /> });

interface PlayerMatchViewProps {
  match: LeaderboardMatch;
  playerId: string;
  playerById: Map<string, LeaderboardPlayer>;
  playerPaths: Readonly<Record<string, string>>;
}

/**
 * One match on a player's page, shown on the in-game scoreboard.
 * Falls back to the team lists when there is no scoreboard to show.
 */
export const PlayerMatchView = memo(function PlayerMatchView({
  match,
  playerId,
  playerById,
  playerPaths,
}: PlayerMatchViewProps) {
  const [series, setSeries] = useState<RankedMatchSeries | null>(null);
  const [failed, setFailed] = useState(false);
  // A best of 3 scores games won, so the two add up to the games played.
  const gameCount = match.format === "bo3" ? match.score[0] + match.score[1] : 1;

  useEffect(() => {
    if (failed) return;
    let cancelled = false;
    // The scoreboard code is fetched alongside its data, not after it.
    Promise.all([loadSeriesDetail(match.id, gameCount), loadGameTabs()])
      .then(([result]) => {
        if (!cancelled) setSeries(result);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [failed, gameCount, match.id]);

  // Known from the match itself, so these show while the scoreboard loads.
  const bannerProps = {
    mapName: match.map,
    image: resolveRankedMap(match.maps[0] ?? match.map).image,
    mode: match.mode,
    finishedAt: match.finishedAt,
  };
  const teamLists = (
    <MatchResults
      match={match}
      focusedPlayerId={playerId}
      playerById={playerById}
      playerPaths={playerPaths}
    />
  );

  if (failed) {
    return (
      <div className="space-y-4">
        <MapBanner {...bannerProps} />
        <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          <p>The scoreboard could not be loaded.</p>
          <Button type="button" variant="outline" size="sm" onClick={() => setFailed(false)}>
            Try again
          </Button>
        </div>
        {teamLists}
      </div>
    );
  }

  const hasScoreboard = series?.games.some((game) =>
    game.players.some((player) => player.scoreboard != null),
  );
  if (series && !hasScoreboard) {
    return (
      <div className="space-y-4">
        <MapBanner {...bannerProps} />
        {teamLists}
      </div>
    );
  }

  const entry = match.players.find((player) => player.id === playerId);
  const won = didPlayerWin(match, playerId);
  const name = entry?.name ?? "This player";
  const eloChange = entry?.eloChange ?? null;
  const result = (
    <div className="space-y-1 pt-1 text-sm">
      <p>{won === null ? "No winner recorded" : `${name}'s team ${won ? "won" : "lost"}`}</p>
      {/* Each player's change is their own, so say whose this is. */}
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span className="text-muted-foreground">
          {name}&apos;s Elo{match.format === "bo3" ? " for the series" : ""}
        </span>
        <EloChange
          change={eloChange}
          // The default red is too dark to read as text on this background.
          className={eloChange != null && eloChange < 0 ? "text-red-400" : undefined}
        />
      </p>
    </div>
  );

  if (!series) {
    return (
      <div className="space-y-3">
        <MapBanner {...bannerProps}>{result}</MapBanner>
        <ScoreboardPlaceholder rosterLabel={match.rosterLabel} />
      </div>
    );
  }

  return (
    <SeriesGameTabs
      series={series}
      focusedPlayerId={playerId}
      playerPaths={playerPaths}
      showEloChange
      showMapBanner
      bannerDetails={result}
    />
  );
});
