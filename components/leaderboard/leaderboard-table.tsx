"use client";

import { memo, useCallback } from "react";

import { RacePortrait } from "@/components/leaderboard/race-portrait";
import { PlayerIdentity, RankTierMark } from "@/components/leaderboard/rank-tier-mark";
import { SortableColumnHeader } from "@/components/matches/sortable-column-header";
import { formatElo, formatKd, formatPercent } from "@/lib/leaderboard-stats";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { cn } from "@/lib/utils";
import type {
  LeaderboardPlayer,
  LeaderboardSort,
  LeaderboardSortKey,
  RaceLeaderboardRow,
  RankedRace,
} from "@/types";

interface LeaderboardTableProps {
  players: LeaderboardPlayer[];
  /** Number shown beside each player, by id. Follows the current sort. */
  places: ReadonlyMap<string, number>;
  raceRows?: RaceLeaderboardRow[];
  race?: RankedRace;
  /** Whether the figures are career totals rather than a recent stretch. */
  isCareer: boolean;
  sort: LeaderboardSort;
  onSort: (key: LeaderboardSortKey) => void;
  onSelectPlayer: (playerId: string) => void;
  highlightedName?: string | null;
}

const CAREER_COLUMNS: {
  key: LeaderboardSortKey;
  label: string;
  shortLabel: string;
  align: "left" | "right";
}[] = [
  { key: "elo", label: "Elo", shortLabel: "Elo", align: "right" },
  { key: "wins", label: "W/L Record", shortLabel: "W/L", align: "right" },
  { key: "winRate", label: "Win\u00a0%", shortLabel: "WR", align: "right" },
  { key: "kd", label: "Career K/D", shortLabel: "K/D", align: "right" },
  { key: "matches", label: "Matches", shortLabel: "M", align: "right" },
];

const RACE_COLUMNS: typeof CAREER_COLUMNS = [
  { key: "maps", label: "Maps", shortLabel: "Maps", align: "right" },
  { key: "wins", label: "W/L Record", shortLabel: "W/L", align: "right" },
  { key: "winRate", label: "Win\u00a0%", shortLabel: "WR", align: "right" },
  { key: "kd", label: "K/D", shortLabel: "K/D", align: "right" },
];

/**
 * Fixed widths, so the table does not re-balance its columns when a sort puts
 * different rows on the page. Each fits its header label (the sort arrow sits in
 * the padding), and Elo also fits the tier emblem; Player takes what is left.
 */
const COLUMN_WIDTH: Record<LeaderboardSortKey, string> = {
  rank: "w-16",
  elo: "w-28",
  wins: "w-24",
  winRate: "w-[5.25rem]",
  kd: "w-[5.8rem]",
  matches: "w-[6.7rem]",
  maps: "w-[4.6rem]",
};

function nameIsHighlighted(name: string, highlightedName?: string | null): boolean {
  return (
    highlightedName != null &&
    name.trim().toLowerCase() === highlightedName.trim().toLowerCase()
  );
}

export const LeaderboardTable = memo(function LeaderboardTable({
  players,
  places,
  raceRows,
  race,
  isCareer,
  sort,
  onSort,
  onSelectPlayer,
  highlightedName,
}: LeaderboardTableProps) {
  const handleSort = useCallback(
    (key: LeaderboardSortKey) => {
      onSort(key);
    },
    [onSort],
  );
  const columns =
    raceRows && race
      ? RACE_COLUMNS
      : isCareer
        ? CAREER_COLUMNS
        : CAREER_COLUMNS.map((column) =>
            column.key === "kd" ? { ...column, label: "K/D" } : column,
          );

  return (
    // Without overflow-y-hidden, a pixel of vertical spill during a re-sort adds a
    // scrollbar inside the box and shifts every column by its width.
    <div className="hidden overflow-x-auto overflow-y-hidden rounded-xl border border-border/60 md:block">
      <table className="w-full min-w-[40rem] table-fixed border-collapse text-sm">
        <thead className="bg-muted/40 text-muted-foreground">
          <tr>
            <th
              scope="col"
              className={cn(
                "px-4 py-3 text-left text-xs font-medium uppercase tracking-wider",
                COLUMN_WIDTH.rank,
              )}
            >
              <span aria-hidden="true">#</span>
              <span className="sr-only">Position</span>
            </th>
            <th
              scope="col"
              className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider"
            >
              Player
            </th>
            {raceRows && race ? (
              <th
                scope="col"
                className="w-16 px-2 py-3 text-center text-xs font-medium uppercase tracking-wider"
              >
                Race
              </th>
            ) : null}
            {columns.map((column) => (
              <SortableColumnHeader
                key={column.key}
                label={column.label}
                shortLabel={column.shortLabel}
                align={column.align}
                direction={sort.key === column.key ? sort.direction : undefined}
                onSort={() => handleSort(column.key)}
                className={COLUMN_WIDTH[column.key]}
              />
            ))}
          </tr>
        </thead>
        <tbody>
          {raceRows && race
            ? raceRows.map((row) => (
                <RaceStandingRow
                  key={row.player.id}
                  row={row}
                  place={places.get(row.player.id) ?? row.rank}
                  race={race}
                  highlighted={nameIsHighlighted(row.player.name, highlightedName)}
                  onSelectPlayer={onSelectPlayer}
                />
              ))
            : players.map((player) => (
                <tr
                  key={player.id}
                  data-flip-id={player.id}
                  tabIndex={0}
                  className={cn(
                    "cursor-pointer border-t border-border/50 transition-colors hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                    nameIsHighlighted(player.name, highlightedName) && "bg-primary/10",
                  )}
                  onClick={() => onSelectPlayer(player.id)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onSelectPlayer(player.id);
                    }
                  }}
                >
                  <td className="px-4 py-2.5 font-semibold tabular-nums text-muted-foreground">
                    {places.get(player.id) ?? player.rank}
                  </td>
                  <td className="px-4 py-2.5">
                    <PlayerIdentity name={player.name} nameClassName="font-medium" />
                  </td>
                  <td className="px-4 py-2.5 font-semibold tabular-nums">
                    {/* A fixed number slot keeps the emblems in one straight line. */}
                    <span className="flex items-center justify-end gap-2">
                      <RankTierMark tier={player.tier} size={24} />
                      <span className="w-11 text-right">
                        <AnimatedNumber value={formatElo(player.elo)} initial="none" />
                      </span>
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">
                    {player.wins}–{player.losses}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums">
                    {formatPercent(player.winRate)}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums">
                    {formatKd(player.kd)}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">
                    {player.matches}
                  </td>
                </tr>
              ))}
        </tbody>
      </table>
    </div>
  );
});

const RaceStandingRow = memo(function RaceStandingRow({
  row,
  place,
  race,
  highlighted,
  onSelectPlayer,
}: {
  row: RaceLeaderboardRow;
  place: number;
  race: RankedRace;
  highlighted: boolean;
  onSelectPlayer: (playerId: string) => void;
}) {
  return (
    <tr
      data-flip-id={row.player.id}
      tabIndex={0}
      className={cn(
        "cursor-pointer border-t border-border/50 transition-colors hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
        highlighted && "bg-primary/10",
      )}
      onClick={() => onSelectPlayer(row.player.id)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelectPlayer(row.player.id);
        }
      }}
    >
      <td className="px-4 py-2.5 font-semibold tabular-nums text-muted-foreground">
        {place}
      </td>
      <td className="px-4 py-2.5">
        <PlayerIdentity
          name={row.player.name}
          tier={row.player.tier}
          nameClassName="font-medium"
        />
      </td>
      <td className="px-2 py-2.5">
        <span className="flex justify-center">
          <RacePortrait race={race} team={row.team} size={22} />
        </span>
      </td>
      <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{row.maps}</td>
      <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">
        {row.wins}–{row.losses}
      </td>
      <td className="px-4 py-2.5 text-right tabular-nums">{formatPercent(row.winRate)}</td>
      <td className="px-4 py-2.5 text-right tabular-nums">{formatKd(row.kd)}</td>
    </tr>
  );
});
