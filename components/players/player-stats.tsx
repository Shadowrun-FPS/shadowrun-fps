"use client";

import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft } from "lucide-react";

import { EloChange } from "@/components/leaderboard/elo-change";
import { LadderCards } from "@/components/leaderboard/ladder-cards";
import { MatchResults } from "@/components/leaderboard/match-results";
import { RaceMark } from "@/components/leaderboard/race-mark";
import { RankTierMark } from "@/components/leaderboard/rank-tier-mark";
import { CareerStats } from "@/components/players/career-stats";
import { PlayerActionButtons } from "@/components/players/player-action-buttons";
import { RacePicker } from "@/components/players/race-picker";
import { Button } from "@/components/ui/button";
import { LocalDateTime } from "@/components/local-date-time";
import {
  didPlayerWin,
  formatPlayerMatchScore,
  getPlayerMatches,
} from "@/lib/leaderboard-stats";
import { orderRaces, portraitTeam, raceBreakdowns, raceStandings } from "@/lib/player-race";
import { combinedRaceCounts, findLadderProfile, sheetHistoryMatches } from "@/lib/player-sheet";
import { ladderLabel } from "@/lib/ranked-ladder";
import { cn } from "@/lib/utils";
import type {
  LeaderboardMatch,
  LeaderboardPayload,
  LeaderboardPlayer,
  RankedLadderId,
  RankedRace,
} from "@/types";

const GAMES_PAGE_SIZE = 8;

interface PlayerStatsProps {
  data: LeaderboardPayload;
  playerId: string;
  /** How many players each ladder ranks. `data` only holds this player's circle. */
  ladderSizes: Record<RankedLadderId, number>;
  /** Player page address by id, for the names in a match. */
  playerPaths: Readonly<Record<string, string>>;
}

export const PlayerStats = memo(function PlayerStats({
  data,
  playerId,
  ladderSizes,
  playerPaths,
}: PlayerStatsProps) {
  const teamProfile = findLadderProfile(data.ladders.team, playerId);
  const duoProfile = findLadderProfile(data.ladders["2v2"], playerId);
  const player = teamProfile ?? duoProfile;
  const playerMatches = useMemo(
    () => getPlayerMatches(sheetHistoryMatches(data), playerId),
    [data, playerId],
  );
  const ladderChoices = useMemo(() => {
    const choices: RankedLadderId[] = [];
    if (teamProfile || playerMatches.some((match) => match.ladder === "team")) choices.push("team");
    if (duoProfile || playerMatches.some((match) => match.ladder === "2v2")) choices.push("2v2");
    return choices;
  }, [duoProfile, playerMatches, teamProfile]);
  const [pickedLadder, setPickedLadder] = useState<RankedLadderId | null>(null);
  const [visibleCount, setVisibleCount] = useState(GAMES_PAGE_SIZE);
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
  const [selectedRace, setSelectedRace] = useState<RankedRace | null>(null);

  const careerLadder: RankedLadderId =
    pickedLadder && ladderChoices.includes(pickedLadder)
      ? pickedLadder
      : ladderChoices.includes("team")
        ? "team"
        : "2v2";
  const career = careerLadder === "2v2" ? duoProfile : teamProfile;
  const careerIsPublic = career
    ? data.ladders[careerLadder].players.some((entry) => entry.id === career.id)
    : false;
  const sizedMatches = useMemo(
    () => playerMatches.filter((match) => match.ladder === careerLadder),
    [careerLadder, playerMatches],
  );
  const profiles = useMemo(
    () =>
      [teamProfile, duoProfile].filter((profile): profile is LeaderboardPlayer => profile !== null),
    [duoProfile, teamProfile],
  );
  const raceCounts = useMemo(
    () => combinedRaceCounts(playerMatches, playerId, profiles),
    [playerId, playerMatches, profiles],
  );
  const raceRows = useMemo(
    () => raceBreakdowns(playerMatches, playerId),
    [playerId, playerMatches],
  );
  const raceOrder = useMemo(
    () => orderRaces(raceStandings(raceCounts, raceRows)),
    [raceCounts, raceRows],
  );
  const selectedMatch = useMemo(
    () =>
      selectedMatchId
        ? (playerMatches.find((match) => match.id === selectedMatchId) ?? null)
        : null,
    [playerMatches, selectedMatchId],
  );
  const selectedMatchStandings = useMemo(() => {
    const byId = new Map<string, LeaderboardPlayer>();
    if (!selectedMatch) return byId;
    const board = data.ladders[selectedMatch.ladder];
    for (const entry of [...board.players, ...board.unlistedPlayers]) {
      byId.set(entry.id, entry);
    }
    return byId;
  }, [data, selectedMatch]);

  useEffect(() => {
    setVisibleCount(GAMES_PAGE_SIZE);
    setSelectedMatchId(null);
    setSelectedRace(null);
  }, [careerLadder, playerId]);

  useEffect(() => {
    if (!selectedMatchId) return;
    document.getElementById("player-stats")?.scrollIntoView({ block: "start" });
  }, [selectedMatchId]);

  const pickRace = useCallback((race: RankedRace | null) => {
    setSelectedRace(race);
    setVisibleCount(GAMES_PAGE_SIZE);
  }, []);
  const loadMore = useCallback(() => {
    setVisibleCount((current) => current + GAMES_PAGE_SIZE);
  }, []);
  const openMatch = useCallback((matchId: string) => {
    setSelectedMatchId(matchId);
  }, []);
  const closeMatch = useCallback(() => {
    setSelectedMatchId(null);
  }, []);

  if (!player) return null;

  const raceOptions = raceOrder.map((race) => ({
    race,
    team: portraitTeam(playerMatches, playerId, race, raceCounts),
    maps: raceCounts ? (raceCounts[race] ?? 0) : null,
    breakdown: raceRows.find((row) => row.race === race) ?? null,
  }));
  // One list: the ladder's games, or the picked race's games from both ladders.
  const raceMatches = raceRows.find((row) => row.race === selectedRace)?.matches ?? null;
  const listedMatches = raceMatches ?? sizedMatches;
  const visibleMatches = listedMatches.slice(0, visibleCount);
  const remaining = listedMatches.length - visibleCount;
  const display = career ?? player;

  return (
    <article id="player-stats" className="scroll-mt-24 space-y-5">
      <header className="space-y-3">
        <div className="flex items-start gap-2">
          <RankTierMark tier={display.tier} size={36} />
          <h1 className="min-w-0 break-words text-2xl font-semibold tracking-tight">
            {player.name}
          </h1>
        </div>
        {career && careerIsPublic ? (
          <p className="text-sm text-muted-foreground">
            Rank {career.rank} of {ladderSizes[careerLadder]} in {ladderLabel(careerLadder)}
          </p>
        ) : (
          <p className="sr-only">Career stats for a player who is not on the public leaderboard.</p>
        )}
        <PlayerActionButtons playerId={player.id} ladder={careerLadder} />
      </header>

      {selectedMatch ? (
        <div className="space-y-3">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={closeMatch}
            className="-ml-2 w-fit gap-1 px-2"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            Back
          </Button>
          <h2 className="text-xl font-semibold tracking-tight">{selectedMatch.map}</h2>
          <p className="text-sm text-muted-foreground">
            {selectedMatch.mode} on <LocalDateTime iso={selectedMatch.finishedAt} />
          </p>
          <MatchResults
            match={selectedMatch}
            focusedPlayerId={player.id}
            playerById={selectedMatchStandings}
            playerPaths={playerPaths}
          />
        </div>
      ) : (
        <>
          <LadderCards
            cards={ladderChoices.map((id) => ({
              ladder: id,
              profile: id === "2v2" ? duoProfile : teamProfile,
            }))}
            ladder={careerLadder}
            onChange={setPickedLadder}
          />

          {career ? (
            <section className="space-y-2">
              <h2 className="text-sm font-medium">
                {ladderLabel(careerLadder)} career
              </h2>
              <CareerStats career={career} />
            </section>
          ) : null}

          <section id="races" className="scroll-mt-24 space-y-2">
            <h2 className="text-sm font-medium">Races</h2>
            <p className="text-xs text-muted-foreground">
              {raceRows.length > 0
                ? "Both ladders counted together. Pick a race for its stats and games."
                : "No race data for this player yet."}
            </p>
            <RacePicker options={raceOptions} selected={selectedRace} onSelect={pickRace} />
          </section>

          <section className="space-y-2">
            <div className="flex min-h-9 items-center justify-between gap-2">
              <h2 className="text-sm font-medium" aria-live="polite">
                {raceMatches ? `${selectedRace} games` : "Recent games"}
              </h2>
              {raceMatches ? (
                <Button type="button" variant="ghost" size="sm" onClick={() => pickRace(null)}>
                  Show all
                </Button>
              ) : null}
            </div>
            {listedMatches.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No recent ranked matches in this snapshot.
              </p>
            ) : (
              <>
                <MatchList
                  matches={visibleMatches}
                  playerId={player.id}
                  showRoster={raceMatches !== null || careerLadder === "team"}
                  onOpen={openMatch}
                />
                {remaining > 0 ? (
                  <Button type="button" variant="outline" className="w-full" onClick={loadMore}>
                    Load More
                  </Button>
                ) : null}
              </>
            )}
          </section>
        </>
      )}
    </article>
  );
});

const MatchList = memo(function MatchList({
  matches,
  playerId,
  showRoster,
  onOpen,
}: {
  matches: LeaderboardMatch[];
  playerId: string;
  showRoster: boolean;
  onOpen: (matchId: string) => void;
}) {
  return (
    <ul className="space-y-2">
      {matches.map((match) => {
        const won = didPlayerWin(match, playerId);
        const entry = match.players.find((matchPlayer) => matchPlayer.id === playerId);
        const eloChange = entry?.eloChange ?? 0;
        const details = [
          formatPlayerMatchScore(match, playerId),
          showRoster ? match.rosterLabel : null,
        ].filter((part): part is string => Boolean(part));

        return (
          <li key={`${match.ladder}-${match.id}`}>
            <button
              type="button"
              onClick={() => onOpen(match.id)}
              className="w-full rounded-lg border border-border/60 px-3 py-2 text-left transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label={`View results for ${match.map} ${match.mode}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={cn(
                    "rounded-md px-1.5 py-0.5 text-xs font-semibold",
                    won === true && "bg-primary/15 text-primary",
                    won === false && "bg-destructive/15 text-destructive",
                    won === null && "bg-muted text-muted-foreground",
                  )}
                >
                  {won === true ? "W" : won === false ? "L" : "—"}
                </span>
                <EloChange change={eloChange} className="text-sm" />
              </div>
              <p className="mt-1 truncate text-sm">
                {match.map}
                {" "}
                <span className="ml-1 text-muted-foreground">{match.mode}</span>
              </p>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums text-muted-foreground">
                {entry?.race ? <RaceMark race={entry.race} team={entry.team} size={20} /> : null}
                {details.map((detail) => (
                  <span key={detail}>{detail}</span>
                ))}
                <LocalDateTime iso={match.finishedAt} />
              </p>
            </button>
          </li>
        );
      })}
    </ul>
  );
});
