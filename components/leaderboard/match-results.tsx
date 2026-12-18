"use client";

import { memo } from "react";
import Link from "next/link";

import { EloChange } from "@/components/leaderboard/elo-change";
import { RaceHeadshot, RaceName } from "@/components/leaderboard/race-mark";
import { PlayerIdentity } from "@/components/leaderboard/rank-tier-mark";
import {
  RANKED_TEAM_LABELS,
  formatBonus,
  formatPercent,
  getOpposingTeam,
  getPlayerTeam,
  matchPlayerAccuracy,
  sortMatchRoster,
} from "@/lib/leaderboard-stats";
import { cn } from "@/lib/utils";
import type {
  LeaderboardMatch,
  LeaderboardMatchPlayer,
  LeaderboardPlayer,
  RankedTeamId,
} from "@/types";

const TEAM_PANEL_CLASSES: Record<RankedTeamId, string> = {
  0: "border-team-blue/40 bg-team-blue/10",
  1: "border-team-red/40 bg-team-red/10",
};

const TEAM_SCORE_CLASSES: Record<RankedTeamId, string> = {
  0: "text-team-blue",
  1: "text-team-red",
};

interface MatchResultsProps {
  match: LeaderboardMatch;
  focusedPlayerId?: string;
  playerById: Map<string, LeaderboardPlayer>;
  /** Makes each known player's row a button, for views that can swap players in place. */
  onSelectPlayer?: (playerId: string) => void;
  /** Makes rows links instead, keyed by player id. */
  playerPaths?: Readonly<Record<string, string>>;
}

interface MatchTeamPanelProps {
  team: RankedTeamId;
  score: number;
  won: boolean;
  isFocusedTeam: boolean;
  showPerspective: boolean;
  perspectiveLabel: string | null;
  players: LeaderboardMatchPlayer[];
  focusedPlayerId?: string;
  playerById: Map<string, LeaderboardPlayer>;
  onSelectPlayer?: (playerId: string) => void;
  playerPaths?: Readonly<Record<string, string>>;
}

const ROW_CLASS = "block w-full rounded-md px-2.5 py-2 text-left";
const ROW_ACTION_CLASS =
  "transition-colors hover:bg-foreground/5 active:bg-foreground/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const MatchPlayerRow = memo(function MatchPlayerRow({
  player,
  focused,
  standing,
  onSelect,
  href,
}: {
  player: LeaderboardMatchPlayer;
  focused: boolean;
  standing: LeaderboardPlayer | undefined;
  onSelect?: (playerId: string) => void;
  href?: string;
}) {
  const stats = player.stats;
  const content = (
    <>
      <span className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2">
          <PlayerIdentity
            name={player.name}
            tier={standing?.tier}
            markSize={20}
            nameClassName="text-sm font-medium"
            beforeName={
              player.race ? <RaceHeadshot race={player.race} team={player.team} size={20} /> : null
            }
          />
          {player.race ? <RaceName race={player.race} /> : null}
        </span>
        <EloChange change={player.eloChange} className="text-sm" />
      </span>
      {stats ? (
        <span className="mt-1 flex flex-wrap gap-x-3 text-xs tabular-nums text-muted-foreground">
          <span>{stats.kills} K</span>
          <span>{stats.deaths} D</span>
          <span>{stats.resurrects} res</span>
          <span>{formatPercent(matchPlayerAccuracy(player))} acc</span>
          <span>{formatBonus(stats.scoreboardBonus)}</span>
        </span>
      ) : (
        <span className="mt-1 block text-xs text-muted-foreground">No end-game stats</span>
      )}
    </>
  );

  return (
    <li className={cn("rounded-md", focused && "ring-1 ring-primary/70 bg-primary/10")}>
      {onSelect ? (
        <button
          type="button"
          onClick={() => onSelect(player.id)}
          className={cn(ROW_CLASS, ROW_ACTION_CLASS)}
        >
          {content}
        </button>
      ) : href ? (
        // Player pages are rendered per request, so none are fetched ahead.
        <Link href={href} prefetch={false} className={cn(ROW_CLASS, ROW_ACTION_CLASS)}>
          {content}
        </Link>
      ) : (
        <div className={ROW_CLASS}>{content}</div>
      )}
    </li>
  );
});

const MatchTeamPanel = memo(function MatchTeamPanel({
  team,
  score,
  won,
  isFocusedTeam,
  showPerspective,
  perspectiveLabel,
  players,
  focusedPlayerId,
  playerById,
  onSelectPlayer,
  playerPaths,
}: MatchTeamPanelProps) {
  const roster = sortMatchRoster(players, focusedPlayerId);

  return (
    <section
      className={cn("rounded-lg border px-3 py-3", TEAM_PANEL_CLASSES[team])}
    >
      <header className="mb-2 flex items-center justify-between gap-2">
        <h4 className="flex min-w-0 flex-wrap items-center gap-2 text-sm font-semibold">
          <span className="min-w-0">{RANKED_TEAM_LABELS[team]}</span>
          {won ? (
            <span className="rounded-md bg-primary/15 px-1.5 py-0.5 text-[0.65rem] font-semibold uppercase tracking-wide text-primary">
              Won
            </span>
          ) : showPerspective && isFocusedTeam ? (
            <span className="rounded-md bg-destructive/15 px-1.5 py-0.5 text-[0.65rem] font-semibold uppercase tracking-wide text-destructive">
              Lost
            </span>
          ) : null}
          {showPerspective && isFocusedTeam && perspectiveLabel ? (
            <span className="text-xs font-medium text-muted-foreground">
              {perspectiveLabel}
            </span>
          ) : null}
        </h4>
        <p
          className={cn(
            "text-lg font-semibold tabular-nums",
            TEAM_SCORE_CLASSES[team],
          )}
        >
          {score}
        </p>
      </header>
      {roster.length === 0 ? (
        <p className="text-sm text-muted-foreground">No players recorded.</p>
      ) : (
        <ul className="space-y-1">
          {roster.map((player) => (
            <MatchPlayerRow
              key={player.id}
              player={player}
              focused={player.id === focusedPlayerId}
              standing={playerById.get(player.id)}
              onSelect={playerById.has(player.id) ? onSelectPlayer : undefined}
              href={player.id === focusedPlayerId ? undefined : playerPaths?.[player.id]}
            />
          ))}
        </ul>
      )}
    </section>
  );
});

export const MatchResults = memo(function MatchResults({
  match,
  focusedPlayerId,
  playerById,
  onSelectPlayer,
  playerPaths,
}: MatchResultsProps) {
  const winner = match.winningTeam;
  const focusedTeam = focusedPlayerId
    ? getPlayerTeam(match, focusedPlayerId)
    : null;
  const leftTeam = focusedTeam ?? winner;
  const rightTeam = getOpposingTeam(leftTeam);
  const leftWon = leftTeam === winner;
  const showPerspective = focusedTeam != null;
  const focusedName =
    match.players.find((player) => player.id === focusedPlayerId)?.name ?? null;
  const perspectiveLabel = focusedName ? `${focusedName}'s team` : "This player's team";

  return (
    <div className="space-y-4">
      <div className="text-center">
        <p className="flex items-baseline justify-center gap-3 text-3xl font-semibold tabular-nums tracking-tight">
          <span className={TEAM_SCORE_CLASSES[leftTeam]}>
            {match.score[leftTeam]}
          </span>
          <span className="text-xl font-medium text-muted-foreground">–</span>
          <span className={TEAM_SCORE_CLASSES[rightTeam]}>
            {match.score[rightTeam]}
          </span>
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {!match.decisive
            ? "No winner recorded"
            : showPerspective
              ? `${perspectiveLabel} ${leftWon ? "won" : "lost"}`
              : `${RANKED_TEAM_LABELS[winner]} won`}
          {match.format === "bo3"
            ? ", best of 3"
            : match.rosterLabel
              ? `, ${match.rosterLabel}`
              : ""}
        </p>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <MatchTeamPanel
          team={leftTeam}
          score={match.score[leftTeam]}
          won={leftWon}
          isFocusedTeam={focusedTeam === leftTeam}
          showPerspective={showPerspective}
          perspectiveLabel={perspectiveLabel}
          players={match.players.filter((player) => player.team === leftTeam)}
          focusedPlayerId={focusedPlayerId}
          playerById={playerById}
          onSelectPlayer={onSelectPlayer}
          playerPaths={playerPaths}
        />
        <MatchTeamPanel
          team={rightTeam}
          score={match.score[rightTeam]}
          won={!leftWon}
          isFocusedTeam={false}
          showPerspective={showPerspective}
          perspectiveLabel={perspectiveLabel}
          players={match.players.filter((player) => player.team === rightTeam)}
          focusedPlayerId={focusedPlayerId}
          playerById={playerById}
          onSelectPlayer={onSelectPlayer}
          playerPaths={playerPaths}
        />
      </div>
    </div>
  );
});
