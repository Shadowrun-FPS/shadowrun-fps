"use client";

import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, Flame, GitCompare } from "lucide-react";
import Link from "next/link";

import { EloChange } from "@/components/leaderboard/elo-change";
import { LadderSwitch } from "@/components/leaderboard/ladder-switch";
import { MatchResults } from "@/components/leaderboard/match-results";
import { RaceMark } from "@/components/leaderboard/race-mark";
import { RacePortrait } from "@/components/leaderboard/race-portrait";
import { RankTierMark } from "@/components/leaderboard/rank-tier-mark";
import { StatCell } from "@/components/leaderboard/stat-cell";
import { Button } from "@/components/ui/button";
import { LocalDateTime } from "@/components/local-date-time";
import { compareHref, emptyCompareQuery } from "@/lib/compare/query";
import {
  didPlayerWin,
  formatBonus,
  formatElo,
  formatKd,
  formatPercent,
  formatPlayerMatchScore,
  formatStatAverage,
  getPlayerMatches,
  perStatsMatch,
} from "@/lib/leaderboard-stats";
import { orderRaces, portraitTeam, raceBreakdowns, raceStandings } from "@/lib/player-race";
import { combinedRaceCounts, findLadderProfile, sheetHistoryMatches } from "@/lib/player-sheet";
import { rivalsOverviewHref } from "@/lib/rivals/links";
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
}

function raceLabel(race: RankedRace, team: 0 | 1) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <RacePortrait race={race} team={team} size={22} />
      {race}
    </span>
  );
}

export const PlayerStats = memo(function PlayerStats({ data, playerId }: PlayerStatsProps) {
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
  const breakdowns = useMemo(
    () =>
      [...raceRows].sort(
        (left, right) => raceOrder.indexOf(left.race) - raceOrder.indexOf(right.race),
      ),
    [raceOrder, raceRows],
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
  }, [careerLadder, playerId]);

  useEffect(() => {
    if (!selectedMatchId) return;
    document.getElementById("player-stats")?.scrollIntoView({ block: "start" });
  }, [selectedMatchId]);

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

  const visibleMatches = sizedMatches.slice(0, visibleCount);
  const remaining = sizedMatches.length - visibleCount;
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
          <p className="text-sm text-muted-foreground">Rank {career.rank}</p>
        ) : (
          <p className="sr-only">Career stats for a player who is not on the public leaderboard.</p>
        )}
        <nav aria-label="More about this player" className="grid grid-cols-2 gap-2">
          <Button asChild variant="outline" size="sm" className="h-11 sm:h-9">
            <Link href={rivalsOverviewHref(player.id, careerLadder)}>
              <Flame size={16} aria-hidden="true" />
              Rivals
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm" className="h-11 sm:h-9">
            <Link href={compareHref({ ...emptyCompareQuery(), playerIds: [player.id] }, careerLadder)}>
              <GitCompare size={16} aria-hidden="true" />
              Compare
            </Link>
          </Button>
        </nav>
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
            {selectedMatch.mode} · <LocalDateTime iso={selectedMatch.finishedAt} />
          </p>
          <MatchResults
            match={selectedMatch}
            focusedPlayerId={player.id}
            playerById={selectedMatchStandings}
          />
        </div>
      ) : (
        <>
          {ladderChoices.length > 1 ? (
            <LadderSwitch ladder={careerLadder} onChange={setPickedLadder} />
          ) : null}

          {career ? (
            <section className="space-y-2">
              <h2 className="text-sm font-medium">
                {careerLadder === "2v2" ? "2v2 career" : "Team career"}
              </h2>
              <div className="grid grid-cols-2 gap-2">
                <StatCell label="Current ELO" value={formatElo(career.elo)} />
                <StatCell label="Peak ELO" value={formatElo(career.peakElo ?? career.elo)} />
                <StatCell label="W/L Record" value={`${career.wins}–${career.losses}`} />
                <StatCell label="Win %" value={formatPercent(career.winRate)} />
                <StatCell label="K/D" value={formatKd(career.kd)} />
                <StatCell label="Accuracy" value={formatPercent(career.accuracy)} />
                <StatCell label="Avg kills" value={formatStatAverage(career.avgKills)} />
                <StatCell
                  label="Peak kills"
                  value={career.peakKills == null ? "—" : String(career.peakKills)}
                />
                <StatCell
                  label="Avg bonus $/match"
                  value={formatBonus(
                    career.avgBonus ??
                      perStatsMatch(career.totals.scoreboardBonus, career.statsMatches),
                  )}
                />
                <StatCell label="Peak bonus $" value={formatBonus(career.peakBonus)} />
                <StatCell label="Avg bonus $/round" value={formatBonus(career.avgBonusPerRound)} />
                <StatCell label="FF $" value={formatBonus(career.totals.friendlyFireTotal)} />
                <StatCell label="Peak FF $" value={formatBonus(career.peakFriendlyFire)} />
                <StatCell
                  label="Avg res"
                  value={formatStatAverage(
                    career.avgResurrects ??
                      perStatsMatch(career.totals.resurrects, career.statsMatches),
                  )}
                />
              </div>
            </section>
          ) : null}

          <section id="races" className="scroll-mt-24 space-y-2">
            <h2 className="text-sm font-medium">Races</h2>
            <p className="text-xs text-muted-foreground">
              {raceCounts
                ? "Team and 2v2 counted together."
                : "No race data for this player yet."}
            </p>
            <div className="grid grid-cols-2 gap-2">
              {raceOrder.map((race) => {
                const count = raceCounts?.[race] ?? 0;
                return (
                  <StatCell
                    key={race}
                    label={raceLabel(race, portraitTeam(playerMatches, playerId, race, raceCounts))}
                    value={raceCounts ? count.toLocaleString("en-US") : "—"}
                  />
                );
              })}
            </div>
          </section>

          {breakdowns.length > 0 ? (
            <section className="space-y-4" aria-label="Race breakdown">
              <h2 className="text-sm font-medium">Race breakdown</h2>
              {breakdowns.map((breakdown) => (
                <div key={breakdown.race} className="space-y-2">
                  <h3 className="flex items-center gap-2 text-sm font-medium">
                    <RacePortrait race={breakdown.race} team={breakdown.team} size={28} />
                    {breakdown.race}
                  </h3>
                  <div className="grid grid-cols-2 gap-2">
                    <StatCell label="Maps" value={breakdown.maps.toLocaleString("en-US")} />
                    <StatCell label="W/L" value={`${breakdown.wins}–${breakdown.losses}`} />
                    <StatCell label="Win %" value={formatPercent(breakdown.winRate)} />
                    <StatCell label="K/D" value={formatKd(breakdown.kd)} />
                    <StatCell label="Accuracy" value={formatPercent(breakdown.accuracy)} />
                    <StatCell label="Avg kills" value={formatStatAverage(breakdown.avgKills)} />
                    <StatCell
                      label="Peak kills"
                      value={breakdown.peakKills == null ? "—" : breakdown.peakKills.toLocaleString("en-US")}
                    />
                    <StatCell label="Avg bonus $/match" value={formatBonus(breakdown.avgBonus)} />
                    <StatCell label="Peak bonus $" value={formatBonus(breakdown.peakBonus)} />
                    <StatCell label="Avg bonus $/round" value={formatBonus(breakdown.avgBonusPerRound)} />
                    <StatCell label="FF $" value={formatBonus(breakdown.friendlyFire)} />
                    <StatCell label="Peak FF $" value={formatBonus(breakdown.peakFriendlyFire)} />
                    <StatCell
                      label="Resurrects"
                      value={
                        breakdown.resurrects == null
                          ? "—"
                          : breakdown.resurrects.toLocaleString("en-US")
                      }
                    />
                    <StatCell label="Avg res" value={formatStatAverage(breakdown.avgResurrects)} />
                  </div>
                  <MatchList
                    matches={breakdown.matches}
                    playerId={player.id}
                    showRoster
                    onOpen={openMatch}
                  />
                </div>
              ))}
            </section>
          ) : null}

          <section className="space-y-2">
            <h2 className="text-sm font-medium">Recent games</h2>
            {sizedMatches.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No recent ranked matches in this snapshot.
              </p>
            ) : (
              <>
                <MatchList
                  matches={visibleMatches}
                  playerId={player.id}
                  showRoster={careerLadder === "team"}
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
                {match.map} · {match.mode}
              </p>
              <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs tabular-nums text-muted-foreground">
                {entry?.race ? <RaceMark race={entry.race} team={entry.team} size={20} /> : null}
                <span>
                  {details.join(" · ")}
                  {details.length > 0 ? " · " : null}
                  <LocalDateTime iso={match.finishedAt} />
                </span>
              </p>
            </button>
          </li>
        );
      })}
    </ul>
  );
});
