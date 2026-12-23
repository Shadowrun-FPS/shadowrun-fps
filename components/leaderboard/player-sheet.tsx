"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, Flame, GitCompare } from "lucide-react";
import Link from "next/link";

import { LadderCards } from "@/components/leaderboard/ladder-cards";
import { useLadderId, useRosterLabel } from "@/components/leaderboard/ladder-switch";
import { EloChange } from "@/components/leaderboard/elo-change";
import { MatchResults } from "@/components/leaderboard/match-results";
import { RaceMark } from "@/components/leaderboard/race-mark";
import { RacePortrait } from "@/components/leaderboard/race-portrait";
import { PlayerIdentity } from "@/components/leaderboard/rank-tier-mark";
import { StatCell } from "@/components/leaderboard/stat-cell";
import { CareerStats } from "@/components/players/career-stats";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { LocalDateTime } from "@/components/local-date-time";
import {
  didPlayerWin,
  formatPlayerMatchScore,
  getPlayerMatches,
} from "@/lib/leaderboard-stats";
import { compareHref, emptyCompareQuery } from "@/lib/compare/query";
import { orderRaces, portraitTeam, raceBreakdowns, raceStandings } from "@/lib/player-race";
import {
  combinedRaceCounts,
  findLadderProfile,
  sheetHistoryMatches,
} from "@/lib/player-sheet";
import { ladderHoldingRoster } from "@/lib/roster-size";
import { ladderLabel } from "@/lib/ranked-ladder";
import { PlayerActionButtons } from "@/components/players/player-action-buttons";
import { playerDirectory, playerStatsPath } from "@/lib/player-slug";
import { rivalsOverviewHref } from "@/lib/rivals/links";
import { cn } from "@/lib/utils";
import type {
  LeaderboardMatch,
  LeaderboardPayload,
  LeaderboardPlayer,
  RankedLadderId,
  RankedRace,
  RankedTeamId,
} from "@/types";

const GAMES_PAGE_SIZE = 8;

interface PlayerSheetProps {
  player: LeaderboardPlayer | null;
  players: LeaderboardPlayer[];
  matches: LeaderboardMatch[];
  /** Unfiltered team and 2v2 feeds. Recent games and the size strip use this. */
  history?: LeaderboardPayload | null;
  /** Set while match history is still on its way, so nothing reads as "no games". */
  historyStatus?: "ready" | "loading" | "error";
  onRetryHistory?: () => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Public standings rank. Hidden for players kept off the leaderboard. */
  showRank?: boolean;
  /** Hide the Compare shortcut when the sheet is already on the compare page. */
  showCompareLink?: boolean;
  /** Hide the Rivals shortcut when the sheet is already on a rivals page. */
  showRivalsLink?: boolean;
  /**
   * The list the sheet was opened from, when it ranks one team size only, so
   * the sheet shows the same rank number as the list.
   */
  sizeStandings?: { label: string; ladder: RankedLadderId; players: LeaderboardPlayer[] };
}

/** A player reached from a match, and where Back should return to. */
interface Visit {
  playerId: string;
  matchId: string;
  ladder: RankedLadderId;
}

function RaceSkeletonCell({ race, team }: { race: RankedRace; team: RankedTeamId }) {
  return (
    <div className="rounded-lg border border-border/60 bg-muted/30 px-3 py-2" aria-hidden="true">
      <p className="inline-flex items-center gap-1.5 text-[0.65rem] font-medium uppercase tracking-wider text-muted-foreground">
        <RacePortrait race={race} team={team} size={22} />
        {race}
      </p>
      <div className="mt-1.5 h-4 w-10 animate-pulse rounded bg-muted" />
    </div>
  );
}

export const PlayerSheet = memo(function PlayerSheet({
  player: openedPlayer,
  players,
  matches,
  history = null,
  historyStatus = "ready",
  onRetryHistory,
  open,
  onOpenChange,
  showRank = true,
  showCompareLink = true,
  showRivalsLink = true,
  sizeStandings,
}: PlayerSheetProps) {
  const ladder = useLadderId();
  const pageRoster = useRosterLabel();
  const playerById = useMemo(() => {
    const byId = new Map<string, LeaderboardPlayer>();
    const boards = history
      ? [history.ladders.team, history.ladders["2v2"]]
      : [];
    for (const board of boards) {
      for (const entry of [...board.players, ...board.unlistedPlayers]) {
        byId.set(entry.id, entry);
      }
    }
    if (byId.size === 0) {
      for (const entry of players) byId.set(entry.id, entry);
    }
    return byId;
  }, [history, players]);
  const [trail, setTrail] = useState<Visit[]>([]);
  const visit = trail[trail.length - 1];
  const player = openedPlayer
    ? ((visit && playerById.get(visit.playerId)) ?? openedPlayer)
    : null;
  const sourceMatches = useMemo(
    () => (history ? sheetHistoryMatches(history) : matches),
    [history, matches],
  );
  const playerMatches = useMemo(
    () => (player ? getPlayerMatches(sourceMatches, player.id) : []),
    [player, sourceMatches],
  );
  const teamProfile = player
    ? history
      ? findLadderProfile(history.ladders.team, player.id)
      : ladder === "2v2"
        ? null
        : player
    : null;
  const duoProfile = player
    ? history
      ? findLadderProfile(history.ladders["2v2"], player.id)
      : ladder === "2v2"
        ? player
        : null
    : null;
  const ladderChoices = useMemo(() => {
    const choices: RankedLadderId[] = [];
    const playedTeam = playerMatches.some((match) => match.ladder === "team");
    const playedDuo = playerMatches.some((match) => match.ladder === "2v2");
    if (playedTeam || teamProfile) choices.push("team");
    if (playedDuo || duoProfile) choices.push("2v2");
    return choices;
  }, [duoProfile, playerMatches, teamProfile]);
  const [pickedLadder, setPickedLadder] = useState<RankedLadderId | null>(null);
  const [visibleCount, setVisibleCount] = useState(GAMES_PAGE_SIZE);
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
  const wasOpen = useRef(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open && !wasOpen.current) {
      const preferDuo =
        pageRoster === "2v2" ||
        ladder === "2v2" ||
        (history != null && pageRoster != null && ladderHoldingRoster(history, pageRoster) === "2v2");
      const next: RankedLadderId =
        preferDuo && ladderChoices.includes("2v2")
          ? "2v2"
          : ladderChoices.includes("team")
            ? "team"
            : "2v2";
      setPickedLadder(next);
      setVisibleCount(GAMES_PAGE_SIZE);
      setSelectedMatchId(null);
    }
    wasOpen.current = open;
  }, [history, ladder, ladderChoices, open, pageRoster, player?.id]);

  const careerLadder: RankedLadderId =
    pickedLadder && ladderChoices.includes(pickedLadder)
      ? pickedLadder
      : ladderChoices.includes("team")
        ? "team"
        : "2v2";
  const career = careerLadder === "2v2" ? duoProfile : teamProfile;
  const careerBoard = history
    ? history.ladders[careerLadder]
    : null;
  const careerIsPublic = career
    ? careerBoard
      ? careerBoard.players.some((entry) => entry.id === career.id)
      : showRank
    : false;
  const sizedMatches = useMemo(
    () => playerMatches.filter((match) => match.ladder === careerLadder),
    [careerLadder, playerMatches],
  );
  const raceCounts = useMemo(() => {
    if (!player) return null;
    const profiles = [teamProfile, duoProfile].filter(
      (profile): profile is LeaderboardPlayer => profile !== null,
    );
    return combinedRaceCounts(playerMatches, player.id, profiles);
  }, [duoProfile, player, playerMatches, teamProfile]);
  const statsSlug = useMemo(() => {
    if (!player) return null;
    if (!history) return player.id;
    return playerDirectory(history).byId.get(player.id.toLowerCase()) ?? player.id;
  }, [history, player]);
  const raceOrder = useMemo(() => {
    if (!player) return orderRaces(null);
    return orderRaces(
      raceStandings(raceCounts, raceBreakdowns(playerMatches, player.id)),
    );
  }, [player, playerMatches, raceCounts]);

  useEffect(() => {
    setTrail([]);
    setSelectedMatchId(null);
    setVisibleCount(GAMES_PAGE_SIZE);
  }, [openedPlayer?.id]);

  useEffect(() => {
    if (!open) {
      setSelectedMatchId(null);
      setTrail([]);
    }
  }, [open]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [selectedMatchId, player?.id]);

  const visibleMatches = sizedMatches.slice(0, visibleCount);
  const remaining = sizedMatches.length - visibleCount;
  const selectedMatch = useMemo(
    () =>
      selectedMatchId
        ? (sizedMatches.find((match) => match.id === selectedMatchId) ?? null)
        : null,
    [selectedMatchId, sizedMatches],
  );
  const selectedMatchStandings = useMemo(() => {
    if (!history || !selectedMatch) return playerById;
    const board = history.ladders[selectedMatch.ladder];
    const byId = new Map<string, LeaderboardPlayer>();
    for (const entry of [...board.players, ...board.unlistedPlayers]) {
      byId.set(entry.id, entry);
    }
    return byId;
  }, [history, playerById, selectedMatch]);

  const loadMore = useCallback(() => {
    setVisibleCount((current) => current + GAMES_PAGE_SIZE);
  }, []);

  const openMatch = useCallback((matchId: string) => {
    setSelectedMatchId(matchId);
  }, []);

  const closeMatch = useCallback(() => {
    setSelectedMatchId(null);
  }, []);

  const pickLadder = useCallback((next: RankedLadderId) => {
    setPickedLadder(next);
    setVisibleCount(GAMES_PAGE_SIZE);
    setSelectedMatchId(null);
  }, []);

  /** A name in a match: show that player here, keeping the way back. */
  const visitPlayer = (playerId: string) => {
    if (!selectedMatchId || playerId === player?.id) {
      closeMatch();
      return;
    }
    setTrail((current) => [
      ...current,
      { playerId, matchId: selectedMatchId, ladder: careerLadder },
    ]);
    pickLadder(careerLadder);
  };

  const goBack = () => {
    if (!visit) return;
    setTrail((current) => current.slice(0, -1));
    setPickedLadder(visit.ladder);
    setSelectedMatchId(visit.matchId);
  };

  // The size list's own number when this is that list, else the whole ladder's.
  const sizeEntry =
    sizeStandings && sizeStandings.ladder === careerLadder
      ? sizeStandings.players.find((entry) => entry.id === player?.id)
      : undefined;
  const rankLine =
    sizeStandings && sizeEntry
      ? `Rank ${sizeEntry.rank} of ${sizeStandings.players.length} in ${sizeStandings.label}`
      : career
        ? `Rank ${career.rank}${careerBoard ? ` of ${careerBoard.players.length}` : ""} in ${ladderLabel(careerLadder)}`
        : null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className={cn(
          "flex h-[100dvh] max-h-[100dvh] w-full flex-col gap-0 overflow-hidden p-0 top-0 bottom-auto",
          selectedMatch ? "sm:max-w-xl md:max-w-2xl" : "sm:max-w-md",
        )}
      >
        {player ? (
          <>
            <SheetHeader className="shrink-0 space-y-2 px-6 pb-4 pt-6 pr-14 text-left">
              {selectedMatch ? (
                <>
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
                  <SheetTitle className="text-xl tracking-tight sm:text-2xl">
                    {selectedMatch.map}
                  </SheetTitle>
                  <SheetDescription>
                    {selectedMatch.mode} on{" "}
                    <LocalDateTime iso={selectedMatch.finishedAt} />
                  </SheetDescription>
                </>
              ) : (
                <>
                  {visit ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={goBack}
                      className="-ml-2 w-fit gap-1 px-2"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      Back to match
                    </Button>
                  ) : null}
                  <SheetTitle className="text-2xl tracking-tight">
                    <Link
                      href={playerStatsPath(statsSlug ?? player.id)}
                      className="group relative block rounded-sm after:absolute after:inset-x-0 after:-inset-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <PlayerIdentity
                        name={player.name}
                        tier={(career ?? player).tier}
                        markSize={36}
                        nameClassName="text-2xl font-semibold tracking-tight underline-offset-4 group-hover:underline"
                      />
                    </Link>
                  </SheetTitle>
                  {career && careerIsPublic ? (
                    <SheetDescription>{rankLine}</SheetDescription>
                  ) : (
                    <SheetDescription className="sr-only">
                      Career stats for a player who is not on the public leaderboard.
                    </SheetDescription>
                  )}
                  <PlayerActionButtons
                    playerId={player.id}
                    ladder={careerLadder}
                    showRivals={showRivalsLink}
                    showCompare={showCompareLink}
                  />
                </>
              )}
            </SheetHeader>

            <div
              ref={scrollRef}
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-6"
            >
              {selectedMatch ? (
                <MatchResults
                  match={selectedMatch}
                  focusedPlayerId={player.id}
                  playerById={selectedMatchStandings}
                  onSelectPlayer={visitPlayer}
                />
              ) : (
                <>
                  <LadderCards
                    cards={ladderChoices.map((id) => ({
                      ladder: id,
                      profile: id === "2v2" ? duoProfile : teamProfile,
                    }))}
                    ladder={careerLadder}
                    onChange={pickLadder}
                  />

                  {career ? (
                    <section className="mt-5 space-y-2">
                      <h3 className="text-sm font-medium">
                        {ladderLabel(careerLadder)} career
                      </h3>
                      <CareerStats career={career} />
                    </section>
                  ) : null}

                  <section
                    className="mt-5 space-y-2"
                    aria-busy={raceCounts === null || historyStatus === "loading"}
                  >
                    <h3 className="text-sm font-medium">
                      {statsSlug ? (
                        <Link
                          href={`${playerStatsPath(statsSlug)}#races`}
                          className="relative rounded-sm underline-offset-2 after:absolute after:-inset-x-3 after:-inset-y-3.5 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          Races
                        </Link>
                      ) : (
                        "Races"
                      )}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      {historyStatus === "loading"
                        ? "Loading match history…"
                        : raceCounts
                          ? "Both ladders counted together."
                          : "No race data for this player yet."}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {raceOrder.map((race) => {
                        const team = player
                          ? portraitTeam(playerMatches, player.id, race, raceCounts)
                          : 0;
                        if (!raceCounts || historyStatus === "loading") {
                          return <RaceSkeletonCell key={race} race={race} team={team} />;
                        }
                        return (
                          <StatCell
                            key={race}
                            label={
                              <span className="inline-flex items-center gap-1.5">
                                <RacePortrait race={race} team={team} size={22} />
                                {race}
                              </span>
                            }
                            value={raceCounts[race].toLocaleString("en-US")}
                          />
                        );
                      })}
                    </div>
                  </section>

                  <section className="mt-5 space-y-2">
                    <h3 className="text-sm font-medium">Recent Games</h3>
                    {historyStatus === "loading" ? (
                      <div className="space-y-2" role="status" aria-label="Loading recent games">
                        {[0, 1, 2].map((row) => (
                          <div key={row} className="h-[4.75rem] animate-pulse rounded-lg bg-muted/50" />
                        ))}
                      </div>
                    ) : historyStatus === "error" ? (
                      <div className="space-y-2 text-sm text-muted-foreground">
                        <p>Recent games could not be loaded.</p>
                        <Button type="button" variant="outline" size="sm" onClick={onRetryHistory}>
                          Try again
                        </Button>
                      </div>
                    ) : sizedMatches.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        No recent ranked matches in this snapshot.
                      </p>
                    ) : (
                      <>
                        <ul className="space-y-2">
                          {visibleMatches.map((match) => {
                            const won = didPlayerWin(match, player.id);
                            const entry = match.players.find(
                              (matchPlayer) => matchPlayer.id === player.id,
                            );
                            const eloChange = entry?.eloChange ?? 0;
                            const details = [
                              formatPlayerMatchScore(match, player.id),
                              careerLadder === "team" ? match.rosterLabel : null,
                            ].filter((part): part is string => Boolean(part));

                            return (
                              <li key={`${match.ladder}-${match.id}`}>
                                <button
                                  type="button"
                                  onClick={() => openMatch(match.id)}
                                  className="w-full rounded-lg border border-border/60 px-3 py-2 text-left transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                  aria-label={`View results for ${match.map} ${match.mode}`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span
                                      className={cn(
                                        "rounded-md px-1.5 py-0.5 text-xs font-semibold",
                                        won === true && "text-primary",
                                        won === false && "text-destructive",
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
                                    {entry?.race ? (
                                      <RaceMark race={entry.race} team={entry.team} size={20} />
                                    ) : null}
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
                        {remaining > 0 ? (
                          <Button
                            type="button"
                            variant="outline"
                            className="w-full border-primary/40 bg-primary/20 text-primary hover:bg-primary/30 hover:text-primary"
                            onClick={loadMore}
                          >
                            Load More
                          </Button>
                        ) : null}
                      </>
                    )}
                  </section>
                </>
              )}
            </div>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
});
