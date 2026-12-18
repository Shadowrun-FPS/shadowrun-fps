"use client";

import { memo } from "react";

import { RacePortrait } from "@/components/leaderboard/race-portrait";
import { PlayerAvatar } from "@/components/leaderboard/player-avatar";
import { PlayerIdentity, RankTierMark } from "@/components/leaderboard/rank-tier-mark";
import { formatElo, formatKd, formatPercent } from "@/lib/leaderboard-stats";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { cn } from "@/lib/utils";
import type { MainRace } from "@/lib/player-race";
import type { LeaderboardPlayer, RaceLeaderboardRow, RankedRace } from "@/types";

interface LeaderboardRowProps {
  player: LeaderboardPlayer;
  /** Number shown beside the player. Follows the current sort. */
  place: number;
  isHighlighted: boolean;
  /** Adds the match count, for when the list is sorted by it. */
  showMatches?: boolean;
  onSelect: (playerId: string) => void;
  raceRow?: RaceLeaderboardRow;
  race?: RankedRace;
  /** Most-played race for the small icon on the second line (unfiltered view). */
  mainRace?: MainRace | null;
}

export const LeaderboardRow = memo(function LeaderboardRow({
  player,
  place,
  isHighlighted,
  showMatches = false,
  onSelect,
  raceRow,
  race,
  mainRace,
}: LeaderboardRowProps) {
  const shownRace =
    raceRow && race ? { race, team: raceRow.team } : (mainRace ?? null);
  return (
    <button
      type="button"
      data-flip-id={player.id}
      onClick={() => onSelect(player.id)}
      className={cn(
        "flex w-full min-h-11 items-center gap-3 rounded-xl border border-border/60 bg-card px-3 py-2.5 text-left transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:hidden",
        isHighlighted && "border-primary/40 bg-primary/10",
      )}
    >
      <span className="w-6 shrink-0 text-center text-sm font-semibold tabular-nums text-muted-foreground">
        {place}
      </span>
      {/* An avatar, once the export has them, spans both lines. */}
      {!raceRow && player.avatarUrl !== undefined ? (
        <PlayerAvatar name={player.name} src={player.avatarUrl} size={36} />
      ) : null}
      <span className="min-w-0 flex-1">
        {/* The race view has no Elo to sit beside, so the emblem stays here. */}
        <PlayerIdentity
          name={player.name}
          tier={raceRow ? player.tier : undefined}
          nameClassName="font-medium"
          avatarUrl={raceRow ? player.avatarUrl : undefined}
        />
        <span className="mt-0.5 flex items-center gap-1.5 text-xs tabular-nums text-muted-foreground">
          {shownRace ? (
            <RacePortrait race={shownRace.race} team={shownRace.team} size={16} alt="" />
          ) : null}
          {raceRow ? (
            <span className="flex gap-3">
              <span>{raceRow.maps} maps</span>
              <span>{raceRow.wins}–{raceRow.losses} W/L</span>
            </span>
          ) : (
            <span className="flex gap-3">
              {showMatches ? (
                <span>
                  {player.matches} {player.matches === 1 ? "match" : "matches"}
                </span>
              ) : null}
              <span>
                {player.wins}–{player.losses} W/L
              </span>
            </span>
          )}
        </span>
      </span>
      <span className="shrink-0 text-right">
        {raceRow ? (
          <>
            <span className="block text-sm font-semibold tabular-nums">
              {formatPercent(raceRow.winRate)} WR
            </span>
            <span className="text-xs tabular-nums text-muted-foreground">
              {formatKd(raceRow.kd)} K/D
            </span>
          </>
        ) : (
          <>
            <span className="flex items-center justify-end gap-1.5 text-sm font-semibold tabular-nums">
              <RankTierMark tier={player.tier} size={20} />
              <span>
                <AnimatedNumber value={formatElo(player.elo)} initial="none" /> Elo
              </span>
            </span>
            <span className="flex justify-end gap-3 text-xs tabular-nums text-muted-foreground">
              <span>{formatPercent(player.winRate)} WR</span>
              <span>{formatKd(player.kd)} K/D</span>
            </span>
          </>
        )}
      </span>
    </button>
  );
});
